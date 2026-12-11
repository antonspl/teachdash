package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.teachdash.accounts.domain.TeacherDeactivated;
import com.teachdash.sharelinks.domain.ShareTarget;
import com.teachdash.sharelinks.support.ShareLinksApiTest;
import com.teachdash.support.TestClient;

/** R3: storage, lifetime and the end of a link. */
class ShareLinkLifetimeTest extends ShareLinksApiTest {

	/** Fails the deactivation after every plain listener ran, and records how many links the teacher had left then. */
	static class FailureAfterListeners {

		final AtomicInteger linksLeft = new AtomicInteger(-1);
		private final JdbcClient jdbc;

		FailureAfterListeners(JdbcClient jdbc) {
			this.jdbc = jdbc;
		}

		@TransactionalEventListener(phase = TransactionPhase.BEFORE_COMMIT)
		void fail(TeacherDeactivated event) {
			linksLeft.set(jdbc.sql("select count(*) from share_links where teacher_id = :teacher")
					.param("teacher", event.teacherId())
					.query(Integer.class)
					.single());
			throw new IllegalStateException("failure after the share-link listener");
		}
	}

	@TestConfiguration
	static class FailureConfig {

		@Bean
		FailureAfterListeners failureAfterListeners(JdbcClient jdbc) {
			return new FailureAfterListeners(jdbc);
		}
	}

	@org.springframework.beans.factory.annotation.Autowired
	private FailureAfterListeners failure;

	private static boolean found(Optional<ShareTarget> target) {
		return target.isPresent();
	}

	@Test
	@DisplayName("[content-sharing/R3-S1] Only the hash of the token is stored")
	void onlyTheHashOfTheTokenIsStored() {
		// given a logged-in teacher A with the course "English B1" and its lesson "Greetings"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A creates the link of the course and the link of the lesson
		var courseCreate = teacher.post(courseUrl(course));
		var lessonCreate = teacher.post(lessonUrl(course, lesson));
		String courseToken = tokenOf(courseCreate);
		String lessonToken = tokenOf(lessonCreate);

		// then each stored row holds a 64-character token_hash equal to the SHA-256 hex of the token in the response link
		courseCreate.then().statusCode(200);
		lessonCreate.then().statusCode(200);
		String courseHash = jdbc.sql("select token_hash from share_links where course_id = :id")
				.param("id", course).query(String.class).single();
		String lessonHash = jdbc.sql("select token_hash from share_links where lesson_id = :id")
				.param("id", lesson).query(String.class).single();
		assertEquals(64, courseHash.length());
		assertEquals(sha256Hex(courseToken), courseHash);
		assertEquals(64, lessonHash.length());
		assertEquals(sha256Hex(lessonToken), lessonHash);
		// and no stored column holds the token or the full link
		List<String> rows = jdbc.sql("select to_jsonb(s)::text from share_links s").query(String.class).list();
		for (String row : rows) {
			assertFalse(row.contains(courseToken) || row.contains(lessonToken), "a row holds a token");
			assertFalse(row.contains("/share#token="), "a row holds a link");
		}
		// and the lookup of each token finds its own target
		assertFoundCourse(courseToken, course, teacherA);
		assertFoundLesson(lessonToken, lesson, course, teacherA);
		// and the lookup of the hash string as a token finds nothing
		assertNotFound(courseHash);
		assertNotFound(lessonHash);
	}

	@Test
	@DisplayName("[content-sharing/R3-S2] A link never expires")
	void aLinkNeverExpires() {
		// given a logged-in teacher A with the lesson "Басни Крылова" and its link L1 and the course link C1
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID course = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID lesson = createLesson(teacherA, course, "Басни Крылова", 1);
		String lessonToken = insertLessonLink(teacherA, lesson);
		String courseToken = insertCourseLink(teacherA, course);
		TestClient teacher = loggedInAs("a@example.com");

		// when the test sets created_at of both link rows back 400 days directly in SQL and teacher A reads both links
		jdbc.sql("update share_links set created_at = created_at - interval '400 days'").update();
		var courseRead = teacher.get(courseUrl(course));
		var lessonRead = teacher.get(lessonUrl(course, lesson));

		// then both reads are 200 with active true
		courseRead.then().statusCode(200).body("active", equalTo(true));
		lessonRead.then().statusCode(200).body("active", equalTo(true));
		// and the lookup of L1's and C1's tokens still finds the lesson and the course
		assertFoundLesson(lessonToken, lesson, course, teacherA);
		assertFoundCourse(courseToken, course, teacherA);
	}

	@Test
	@DisplayName("[content-sharing/R3-S3] The links of a course and of its lessons are independent")
	void theLinksOfACourseAndOfItsLessonsAreIndependent() {
		// given a logged-in teacher A with the course "English B1" with the lessons "Greetings" and "Food", the course link C1, and the lesson links G1 and F1
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, course, "Greetings", 1);
		UUID food = createLesson(teacherA, course, "Food", 2);
		String c1 = insertCourseLink(teacherA, course);
		String g1 = insertLessonLink(teacherA, greetings);
		String f1 = insertLessonLink(teacherA, food);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A regenerates the course link (C2), disables "Greetings"'s link, then regenerates "Food"'s link (F2) and disables the course link
		var c2Create = teacher.post(courseUrl(course));
		String c2 = tokenOf(c2Create);
		boolean afterC2G1 = found(lookup(g1));
		boolean afterC2F1 = found(lookup(f1));
		var greetingsDisable = teacher.delete(lessonUrl(course, greetings));
		boolean afterG1C2 = found(lookup(c2));
		boolean afterG1F1 = found(lookup(f1));
		var f2Create = teacher.post(lessonUrl(course, food));
		String f2 = tokenOf(f2Create);
		boolean afterF2C2 = found(lookup(c2));
		boolean afterF2F1 = found(lookup(f1));
		var courseDisable = teacher.delete(courseUrl(course));
		boolean afterCourseF2 = found(lookup(f2));
		var foodRead = teacher.get(lessonUrl(course, food));
		var greetingsRead = teacher.get(lessonUrl(course, greetings));

		// then after the regenerate of C2 G1 and F1 still resolve
		c2Create.then().statusCode(200);
		assertTrue(afterC2G1);
		assertTrue(afterC2F1);
		// and after the disable of G1 C2 and F1 still resolve
		greetingsDisable.then().statusCode(204);
		assertTrue(afterG1C2);
		assertTrue(afterG1F1);
		// and after F2 C2 still resolves and F1 does not
		f2Create.then().statusCode(200);
		assertTrue(afterF2C2);
		assertFalse(afterF2F1);
		// and after the course link is disabled F2 still resolves
		courseDisable.then().statusCode(204);
		assertTrue(afterCourseF2);
		// and the lessons keep their own reads
		foodRead.then().statusCode(200).body("active", equalTo(true));
		greetingsRead.then().statusCode(200).body("active", equalTo(false));
		assertNotFound(c1);
	}

	@Test
	@DisplayName("[content-sharing/R3-S4] Deleting a lesson or a course removes its links")
	void deletingALessonOrACourseRemovesItsLinks() {
		// given a logged-in teacher A with the course "English B1" with the lessons "Greetings" and "Food" and the course "Литература 9 класс" with the lesson "Басни Крылова", each of the five with a link, and teacher B's course with a link
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		UUID russian = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, russian, "Басни Крылова", 1);
		UUID foreign = createCourse(teacherB, "Грамматика", "ru", null);
		String englishToken = insertCourseLink(teacherA, english);
		String greetingsToken = insertLessonLink(teacherA, greetings);
		String foodToken = insertLessonLink(teacherA, food);
		String russianToken = insertCourseLink(teacherA, russian);
		String fablesToken = insertLessonLink(teacherA, fables);
		String foreignToken = insertCourseLink(teacherB, foreign);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A deletes the lesson "Greetings", then deletes the course "English B1", and then runs the lookup for every token
		var lessonDelete = teacher.delete("/api/teacher/courses/" + english + "/lessons/" + greetings);
		boolean afterLessonGreetings = found(lookup(greetingsToken));
		boolean afterLessonFood = found(lookup(foodToken));
		boolean afterLessonEnglish = found(lookup(englishToken));
		var courseDelete = teacher.delete("/api/teacher/courses/" + english);

		// then after the lesson delete only "Greetings"'s token is gone
		lessonDelete.then().statusCode(204);
		assertFalse(afterLessonGreetings);
		assertTrue(afterLessonFood);
		assertTrue(afterLessonEnglish);
		// and after the course delete the tokens of "English B1" and "Food" are gone too
		courseDelete.then().statusCode(204);
		assertNotFound(englishToken);
		assertNotFound(foodToken);
		assertNotFound(greetingsToken);
		// and the tokens of "Литература 9 класс", "Басни Крылова" and teacher B's course still resolve
		assertFoundCourse(russianToken, russian, teacherA);
		assertFoundLesson(fablesToken, fables, russian, teacherA);
		assertFoundCourse(foreignToken, foreign, teacherB);
		// and no orphan row remains
		assertEquals(3, countRows("share_links"));
	}

	@Test
	@DisplayName("[content-sharing/R3-S5] Deactivation deletes the links for good")
	void deactivationDeletesTheLinksForGood() {
		// given teacher A with a course link C1 and a lesson link L1, and teacher B with a course link C2
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID foreign = createCourse(teacherB, "Грамматика", "ru", null);
		String c1 = insertCourseLink(teacherA, course);
		String l1 = insertLessonLink(teacherA, lesson);
		String c2 = insertCourseLink(teacherB, foreign);
		TestClient admin = loggedInAdmin();

		// when the admin deactivates teacher A, the lookup of C1 and L1 is run, the admin reactivates teacher A, teacher A logs in and reads both links, and the lookup of C1 and L1 is run again
		admin.post("/api/admin/teachers/" + teacherA + "/deactivate").then().statusCode(204);
		boolean c1While = found(lookup(c1));
		boolean l1While = found(lookup(l1));
		admin.post("/api/admin/teachers/" + teacherA + "/reactivate").then().statusCode(204);
		TestClient teacher = newClient();
		teacher.login("a@example.com", "teacher-pass-1").then().statusCode(200);
		var courseRead = teacher.get(courseUrl(course));
		var lessonRead = teacher.get(lessonUrl(course, lesson));
		boolean c1After = found(lookup(c1));
		boolean l1After = found(lookup(l1));

		// then both lookups find nothing, while the teacher is inactive and afterwards
		assertFalse(c1While);
		assertFalse(l1While);
		assertFalse(c1After);
		assertFalse(l1After);
		// and the rows of teacher A are gone for good
		assertEquals(0, teacherLinkRows(teacherA));
		// and both reads are 200 with active false and link null
		for (var response : List.of(courseRead, lessonRead)) {
			response.then().statusCode(200).body("active", equalTo(false)).body("link", nullValue());
		}
		// and the lookup of C2 still finds teacher B's course
		assertFoundCourse(c2, foreign, teacherB);
	}

	@Test
	@DisplayName("[content-sharing/R3-S6] A failed deactivation keeps the links")
	void aFailedDeactivationKeepsTheLinks() {
		// given teacher A with a course link C1 and a lesson link L1, and a failure in the deactivation after the links are deleted
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		String c1 = insertCourseLink(teacherA, course);
		String l1 = insertLessonLink(teacherA, lesson);
		TestClient admin = loggedInAdmin();

		// when the admin deactivates teacher A, and the lookup of C1 and L1 is run
		var deactivation = admin.post("/api/admin/teachers/" + teacherA + "/deactivate");
		var courseTarget = lookup(c1);
		var lessonTarget = lookup(l1);

		// then the deactivation response is 500
		deactivation.then().statusCode(500);
		// and the links were deleted when the failure came
		assertEquals(0, failure.linksLeft.get());
		// and both lookups still find their targets
		assertEquals(Optional.of(course), courseTarget.map(ShareTarget::courseId));
		assertEquals(Optional.of(lesson), lessonTarget.map(ShareTarget::lessonId));
		// and teacher A is still active
		assertTrue(jdbc.sql("select active from users where id = :id").param("id", teacherA)
				.query(Boolean.class).single());
	}
}
