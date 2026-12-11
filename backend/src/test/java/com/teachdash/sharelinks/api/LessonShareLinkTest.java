package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.sharelinks.support.ShareLinksApiTest;
import com.teachdash.support.TestClient;

/** R2. */
class LessonShareLinkTest extends ShareLinksApiTest {

	private static void assertNoLink(Response response) {
		response.then().statusCode(200)
				.body("active", equalTo(false))
				.body("createdAt", nullValue())
				.body("link", nullValue());
	}

	private static void assertNewLink(Response response) {
		response.then().statusCode(200)
				.body("active", equalTo(true))
				.body("createdAt", notNullValue())
				.body("link", startsWith(APP_BASE_URL + "/share#token="));
		assertEquals(43, tokenOf(response).length());
	}

	private static void assertActiveRead(Response read, Response create) {
		read.then().statusCode(200)
				.body("active", equalTo(true))
				.body("createdAt", equalTo(create.path("createdAt")))
				.body("link", nullValue());
	}

	private static void assertNotFoundBody(Response response) {
		response.then().statusCode(404)
				.body("code", equalTo("NOT_FOUND"))
				.body("$", not(hasKey("errors")))
				.body(not(containsString("Грамматика")))
				.body(not(containsString("Падежи")));
	}

	@Test
	@DisplayName("[content-sharing/R2-S1] A teacher creates and reads the link of a lesson, in en and ru")
	void teacherCreatesAndReadsTheLinkOfALesson() {
		// given a logged-in teacher A with the course "English B1" with the lesson "Greetings", and the course "Литература 9 класс" with the lesson "Басни Крылова"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID russian = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, russian, "Басни Крылова", 1);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the link of "Greetings", creates it, reads it again, and creates and reads the link of "Басни Крылова"
		var firstRead = teacher.get(lessonUrl(english, greetings));
		var greetingsCreate = teacher.post(lessonUrl(english, greetings));
		var greetingsRead = teacher.get(lessonUrl(english, greetings));
		var fablesCreate = teacher.post(lessonUrl(russian, fables));
		var fablesRead = teacher.get(lessonUrl(russian, fables));

		// then the first read is 200 with active false, createdAt null and link null
		assertNoLink(firstRead);
		// and each create is 200 with active true, a createdAt and a link with a 43-character token
		assertNewLink(greetingsCreate);
		assertNewLink(fablesCreate);
		// and the two tokens differ
		assertNotEquals(tokenOf(greetingsCreate), tokenOf(fablesCreate));
		// and each later read is 200 with active true, the same createdAt and link null
		assertActiveRead(greetingsRead, greetingsCreate);
		assertActiveRead(fablesRead, fablesCreate);
	}

	@Test
	@DisplayName("[content-sharing/R2-S2] Regenerating gives a new link and revokes the old one at once")
	void regeneratingGivesANewLinkAndRevokesTheOldOne() {
		// given a logged-in teacher A with the lesson "Басни Крылова" and its link L1
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID course = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID lesson = createLesson(teacherA, course, "Басни Крылова", 1);
		String tokenOne = insertLessonLink(teacherA, lesson);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A creates the link again (L2), and the lookup by token is run for the tokens of L1 and L2
		var create = teacher.post(lessonUrl(course, lesson));
		var lookupOne = lookup(tokenOne);
		var lookupTwo = lookup(tokenOf(create));

		// then the create is 200 with a link different from L1
		create.then().statusCode(200).body("link", not(equalTo(urlOf(tokenOne))));
		// and the lookup of L1's token finds nothing
		assertEquals(java.util.Optional.empty(), lookupOne);
		// and the lookup of L2's token finds the lesson
		assertEquals(lesson, lookupTwo.orElseThrow().lessonId());
		// and the lesson has exactly one link
		assertEquals(1, lessonLinkRows(lesson));
	}

	@Test
	@DisplayName("[content-sharing/R2-S3] Disabling removes the link, and disabling twice is still 204")
	void disablingRemovesTheLink() {
		// given a logged-in teacher A with the lessons "Greetings" (with a link L1) and "Food" (no link) in the course "English B1"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, course, "Greetings", 1);
		UUID food = createLesson(teacherA, course, "Food", 2);
		String tokenOne = insertLessonLink(teacherA, greetings);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A disables the link of "Greetings", disables it again, disables the link of "Food", and reads the link of "Greetings"
		var first = teacher.delete(lessonUrl(course, greetings));
		var second = teacher.delete(lessonUrl(course, greetings));
		var foodDisable = teacher.delete(lessonUrl(course, food));
		var read = teacher.get(lessonUrl(course, greetings));

		// then the three disables are 204
		for (Response response : List.of(first, second, foodDisable)) {
			response.then().statusCode(204);
		}
		// and the read is 200 with active false, createdAt null and link null
		assertNoLink(read);
		// and the lookup of L1's token finds nothing
		assertNotFound(tokenOne);
		// and no row of the lesson remains
		assertEquals(0, lessonLinkRows(greetings));
	}

	@Test
	@DisplayName("[content-sharing/R2-S4] Another teacher's, unknown, malformed and misplaced ids are not found")
	void anotherTeachersUnknownMalformedAndMisplacedIdsAreNotFound() {
		// given teacher A logged in with the courses "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra"), and teacher B's course "Грамматика" with the lesson "Падежи" and a link
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		UUID foreign = createCourse(teacherB, "Грамматика", "ru", null);
		UUID cases = createLesson(teacherB, foreign, "Падежи", 1);
		String foreignToken = insertLessonLink(teacherB, cases);
		TestClient teacher = loggedInAs("a@example.com");
		List<String> urls = List.of(
				lessonUrl(foreign, cases),
				lessonUrl(english, cases),
				lessonUrl(foreign, greetings),
				lessonUrl(english, algebra),
				lessonUrl(english, UUID.randomUUID()),
				lessonUrl(english, "not-a-uuid"),
				lessonUrl(UUID.randomUUID(), greetings),
				lessonUrl("not-a-uuid", greetings));

		// when teacher A reads, creates and disables the link of each of the eight lesson and course id pairs
		List<Response> responses = new java.util.ArrayList<>();
		for (String url : urls) {
			responses.add(teacher.get(url));
			responses.add(teacher.post(url));
			responses.add(teacher.delete(url));
		}

		// then all 24 responses are 404 NOT_FOUND with no errors property, none containing "Грамматика" or "Падежи"
		assertEquals(24, responses.size());
		responses.forEach(LessonShareLinkTest::assertNotFoundBody);
		// and no link is created for any lesson of teacher A
		assertEquals(0, teacherLinkRows(teacherA));
		// and teacher B's link is unchanged and still found by its token
		assertFoundLesson(foreignToken, cases, foreign, teacherB);
		assertEquals(1, lessonLinkRows(cases));
	}

	@Test
	@DisplayName("[content-sharing/R2-S5] Only active teachers manage the link, and a missing CSRF token is rejected")
	void onlyActiveTeachersManageTheLink() {
		// given a lesson of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		String url = lessonUrl(course, lesson);
		TestClient admin = loggedInAdmin();
		createStudent("student@example.com", "student-pass-1");
		TestClient student = loggedInAs("student@example.com");
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where email = 'a@example.com'").update();
		TestClient anonymous = newClient();
		createTeacher("b@example.com", "teacher-pass-1");
		TestClient withoutCsrf = loggedInAs("b@example.com").withoutCsrfHeader();

		// when the admin, the student, teacher A and the client each read, create and disable the link of the lesson, and teacher B creates and disables it without a CSRF token
		List<Response> forbidden = List.of(
				admin.get(url), admin.post(url), admin.delete(url),
				student.get(url), student.post(url), student.delete(url));
		List<Response> unauthenticated = List.of(
				deactivated.get(url), deactivated.post(url), deactivated.delete(url),
				anonymous.get(url), anonymous.post(url), anonymous.delete(url));
		List<Response> csrf = List.of(withoutCsrf.post(url), withoutCsrf.delete(url));

		// then the admin's and the student's responses are 403 FORBIDDEN
		for (Response response : forbidden) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and the deactivated teacher's and the client's responses are 401 UNAUTHENTICATED
		for (Response response : unauthenticated) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and teacher B's create and disable are 403 CSRF_INVALID
		for (Response response : csrf) {
			response.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		}
		// and no link exists for the lesson
		assertEquals(0, lessonLinkRows(lesson));
	}

	@Test
	@DisplayName("[content-sharing/R2-S6] Checks run in a fixed order")
	void checksRunInAFixedOrder() {
		// given a logged-in admin, a logged-in teacher A who is then deactivated, and a logged-in teacher B
		TestClient admin = loggedInAdmin();
		createTeacher("a@example.com", "teacher-pass-1");
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where email = 'a@example.com'").update();
		createTeacher("b@example.com", "teacher-pass-1");
		TestClient teacherB = loggedInAs("b@example.com");
		String url = lessonUrl("not-a-uuid", "not-a-uuid");

		// when the admin and teacher A each create the link of the lesson "not-a-uuid" in the course "not-a-uuid", and teacher B reads and creates it
		var adminResponse = admin.post(url);
		var deactivatedResponse = deactivated.post(url);
		var read = teacherB.get(url);
		var create = teacherB.post(url);

		// then the admin's response is 403 FORBIDDEN and teacher A's is 401 UNAUTHENTICATED
		adminResponse.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		deactivatedResponse.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		// and teacher B's two responses are 404 NOT_FOUND
		read.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
		create.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
	}
}
