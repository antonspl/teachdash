package com.teachdash.lessonaccess.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.emptyOrNullString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

import com.teachdash.answers.support.AnswersReadApiTest;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

/** lesson-access R5: all lessons of a course for one student. */
class BulkStudentLessonAccessTest extends AnswersReadApiTest {

	private static final String PASSWORD = "teacher-pass-1";

	private static void assertNoContent(List<Response> responses) {
		for (Response response : responses) {
			response.then().statusCode(204).body(emptyOrNullString());
		}
	}

	private List<AccessRow> accessOf(UUID course, UUID student) {
		return readAccess().stream()
				.filter(row -> row.courseId().equals(course) && row.studentId().equals(student))
				.toList();
	}

	private static Instant openedAtOf(List<AccessRow> rows, UUID lesson) {
		return rows.stream().filter(row -> row.lessonId().equals(lesson)).findFirst().orElseThrow().openedAt();
	}

	@Test
	@DisplayName("[lesson-access/R5-S1] Open all lessons, existing ones keep their time, a large course is one call")
	void openAllLessonsExistingOnesKeepTheirTimeALargeCourseIsOneCall() {
		// given a logged-in teacher A with the course "English B1" with the lessons "Greetings", "Food" and "Travel", the students "Anna" and "Борис" assigned to it
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		UUID travel = createLesson(teacherA, english, "Travel", 3);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		assignCourse(english, anna);
		assignCourse(english, boris);
		// and "Greetings" open for "Anna" since a time T, "Food" open for "Борис", the clock fixed at a later time
		Instant earlier = Instant.now(clock);
		createAccess(english, anna, greetings, earlier);
		createAccess(english, boris, food, earlier);
		testClock().advance(Duration.ofHours(1));
		Instant fixed = Instant.now(clock);
		// and a course "Литература 9 класс" with the lesson "Басни Крылова" with "Anna" assigned to it
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		assignCourse(literature, anna);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A opens all lessons of "English B1" for "Anna"
		var response = openAllLessons(teacher, english, anna);

		// then the response is 204 with an empty body
		response.then().statusCode(204).body(emptyOrNullString());
		// and "Anna" has all three lessons open, "Greetings" with openedAt T and the other two with the fixed clock value
		List<AccessRow> annaRows = accessOf(english, anna);
		assertEquals(Set.of(greetings, food, travel), Set.copyOf(annaRows.stream().map(AccessRow::lessonId).toList()));
		assertEquals(earlier, openedAtOf(annaRows, greetings));
		assertEquals(fixed, openedAtOf(annaRows, food));
		assertEquals(fixed, openedAtOf(annaRows, travel));
		// and "Борис" has only "Food" open
		assertEquals(List.of(new AccessRow(english, boris, food, earlier)), accessOf(english, boris));
		// and "Басни Крылова" is still closed for "Anna"
		assertTrue(accessOf(literature, anna).isEmpty());

		// given also a course with 100 lessons and "Anna" assigned to it
		UUID big = createCourse(teacherA, "Big course", "en", "en");
		for (int i = 1; i <= 100; i++) {
			createLesson(teacherA, big, "Lesson " + i, i);
		}
		assignCourse(big, anna);
		// when teacher A opens all lessons of that course for "Anna", and then opens them again
		var first = openAllLessons(teacher, big, anna);
		testClock().advance(Duration.ofMinutes(1));
		var second = openAllLessons(teacher, big, anna);

		// then both responses are 204, 100 accesses are stored for "Anna" in that course, all with the same openedAt
		assertNoContent(List.of(first, second));
		List<AccessRow> bigRows = accessOf(big, anna);
		assertEquals(100, bigRows.size());
		assertEquals(Set.of(fixed), Set.copyOf(bigRows.stream().map(AccessRow::openedAt).toList()));
	}

	@Test
	@DisplayName("[lesson-access/R5-S2] Close all lessons of one course for one student")
	void closeAllLessonsOfOneCourseForOneStudent() {
		// given a logged-in teacher A with the courses "English B1" (lessons "Greetings", "Food", "Travel") and "Maths" (lesson "Algebra")
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		UUID travel = createLesson(teacherA, english, "Travel", 3);
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		// and the students "Anna" and "Борис" assigned to both, all lessons open for both except "Travel" closed for "Anna"
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		for (UUID student : List.of(anna, boris)) {
			assignCourse(english, student);
			assignCourse(maths, student);
			createAccess(maths, student, algebra);
		}
		createAccess(english, anna, greetings);
		createAccess(english, anna, food);
		for (UUID lesson : List.of(greetings, food, travel)) {
			createAccess(english, boris, lesson);
		}
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A closes all lessons of "English B1" for "Anna", and then closes them again
		var first = closeAllLessons(teacher, english, anna);
		var second = closeAllLessons(teacher, english, anna);

		// then both responses are 204 with an empty body
		assertNoContent(List.of(first, second));
		// and "Anna" has no lesson of "English B1" open, "Anna" still has "Algebra" open, and "Борис" still has all his accesses
		assertEquals(Set.of(key(maths, anna, algebra), key(english, boris, greetings), key(english, boris, food),
				key(english, boris, travel), key(maths, boris, algebra)), accessKeys());
	}

	@Test
	@DisplayName("[lesson-access/R5-S3] Closing keeps the answers and reopening shows them")
	void closingKeepsTheAnswersAndReopeningShowsThem() {
		// given a logged-in teacher A with a course with a lesson with an item, an assigned student "Анна" with a saved answer to it, and the lesson open for her
		Open open = openGapFill("Анна", "anna@example.com", gap("cat"));
		createAnswer(open.student(), open.item(), "correct", "[\"cat\"]");
		TestClient teacher = loggedInAs("a@example.com");
		TestClient student = loggedInAs("anna@example.com");

		// when teacher A closes all lessons of the course for her and then opens them again
		var closed = closeAllLessons(teacher, open.course(), open.student());
		long answersAfterClose = countAnswers();
		var reopened = openAllLessons(teacher, open.course(), open.student());

		// then both responses are 204
		assertNoContent(List.of(closed, reopened));
		// and her answer is stored after the close
		assertEquals(1, answersAfterClose);
		// and after the reopen she reads it again
		JsonNode entries = okEntries(studentReads(student, open.course(), open.lesson()), 1);
		assertEquals(open.item().toString(), entries.get(0).get("itemId").asString());
		assertEquals("correct", entries.get(0).get("result").asString());
		assertEquals(strings("cat"), entries.get(0).get("answer"));
	}

	@Test
	@DisplayName("[lesson-access/R5-S4] Closing removes the student from a live session of a closed lesson")
	void closingRemovesTheStudentFromALiveSessionOfAClosedLesson() {
		// given a logged-in teacher A with a course with the lessons "Greetings" and "Food", the students "Anna" and "Борис" assigned to it, both lessons open for both
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, course, "Greetings", 1);
		UUID food = createLesson(teacherA, course, "Food", 2);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		for (UUID student : List.of(anna, boris)) {
			assignCourse(course, student);
			createAccess(course, student, greetings);
			createAccess(course, student, food);
		}
		// and a live session on "Greetings" with both as participants
		UUID session = startLiveSession(teacherA, course, greetings, anna, boris);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A closes all lessons of the course for "Anna"
		var response = closeAllLessons(teacher, course, anna);

		// then the response is 204
		response.then().statusCode(204);
		// and "Anna" is no longer a participant, "Борис" still is
		assertEquals(Set.of(boris), participantsOf(session));
		// and the live session is still running
		assertTrue(isRunning(session));
	}

	@Test
	@DisplayName("[lesson-access/R5-S5] A course without lessons gives 204 and changes nothing")
	void aCourseWithoutLessonsGives204AndChangesNothing() {
		// given a logged-in teacher A with a course with no lessons and an assigned student "Anna"
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID empty = createCourse(teacherA, "Empty", "en", "en");
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(empty, anna);
		// and another course with a lesson open for "Anna"
		UUID other = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, other, "Greetings", 1);
		assignCourse(other, anna);
		createAccess(other, anna, greetings);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A opens and then closes all lessons of the empty course for "Anna"
		var opened = openAllLessons(teacher, empty, anna);
		var closed = closeAllLessons(teacher, empty, anna);

		// then both responses are 204 with an empty body
		assertNoContent(List.of(opened, closed));
		// and the other course's access for "Anna" is unchanged, and no access is stored for the empty course
		assertEquals(Set.of(key(other, anna, greetings)), accessKeys());
		assertEquals(1, countAccess());
	}

	@Test
	@DisplayName("[lesson-access/R5-S6] Another teacher's, unknown, malformed and unassigned ids are not found")
	void anotherTeachersUnknownMalformedAndUnassignedIdsAreNotFound() {
		// given teacher A logged in with the course "English B1" (lesson "Greetings") with "Anna" assigned and "Greetings" open for her
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(english, anna);
		createAccess(english, anna, greetings);
		// and teacher A's own student "Вера" assigned to no course, teacher A's own student "Дина" assigned to another course of hers only
		UUID vera = teacherStudent(teacherA, "Вера", "vera@example.com");
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		createLesson(teacherA, maths, "Algebra", 1);
		UUID dina = teacherStudent(teacherA, "Дина", "dina@example.com");
		assignCourse(maths, dina);
		// and teacher B's course "Грамматика" with the lesson "Глагол" and the student "Борис" assigned to it with "Глагол" open for him
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID verb = createLesson(teacherB, grammar, "Глагол", 1);
		UUID boris = teacherStudent(teacherB, "Борис", "boris@example.com");
		assignCourse(grammar, boris);
		createAccess(grammar, boris, verb);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A opens and closes all lessons for "Борис", "Вера", "Дина", an unknown student id and "not-a-uuid" in "English B1"; for "Anna" in "Грамматика", in an unknown course and in the course "not-a-uuid"; and for "Борис" in "Грамматика"
		List<Response> responses = new ArrayList<>();
		List<Object[]> targets = List.of(
				new Object[] { english, boris },
				new Object[] { english, vera },
				new Object[] { english, dina },
				new Object[] { english, UUID.randomUUID() },
				new Object[] { english, "not-a-uuid" },
				new Object[] { grammar, anna },
				new Object[] { UUID.randomUUID(), anna },
				new Object[] { "not-a-uuid", anna },
				new Object[] { grammar, boris });
		for (Object[] target : targets) {
			responses.add(openAllLessons(teacher, target[0], target[1]));
			responses.add(closeAllLessons(teacher, target[0], target[1]));
		}

		// then all responses are 404 NOT_FOUND with no errors property, none contains the names
		assertEquals(18, responses.size());
		for (Response response : responses) {
			assertNotFound(response);
			response.then()
					.body(not(containsString("Борис")))
					.body(not(containsString("Вера")))
					.body(not(containsString("Дина")))
					.body(not(containsString("Грамматика")))
					.body(not(containsString("Глагол")));
		}
		// and the accesses of "Anna" and "Борис" are unchanged and no access is stored for "Вера" or "Дина"
		assertEquals(Set.of(key(english, anna, greetings), key(grammar, boris, verb)), accessKeys());
		assertEquals(2, countAccess());
	}

	@Test
	@DisplayName("[lesson-access/R5-S7] Only active teachers change access, and a role or session error comes before a malformed id")
	void onlyActiveTeachersChangeAccessAndARoleOrSessionErrorComesBeforeAMalformedId() {
		// given a course with a lesson and an assigned student of teacher A, the lesson open for the student
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(course, anna);
		Instant opened = Instant.now(clock);
		createAccess(course, anna, lesson, opened);
		// and a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B
		TestClient admin = loggedInAdmin();
		TestClient student = loggedInAs("anna@example.com");
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where email = 'a@example.com'").update();
		TestClient anonymous = newClient();
		createTeacher("b@example.com", PASSWORD);
		TestClient withoutCsrf = loggedInAs("b@example.com").withoutCsrfHeader();

		// when the admin, the student, teacher A and the client each open and each close all lessons for the student, teacher B does so without a CSRF token
		List<Response> adminResponses = List.of(openAllLessons(admin, course, anna),
				closeAllLessons(admin, course, anna));
		List<Response> studentResponses = List.of(openAllLessons(student, course, anna),
				closeAllLessons(student, course, anna));
		List<Response> deactivatedResponses = List.of(openAllLessons(deactivated, course, anna),
				closeAllLessons(deactivated, course, anna));
		List<Response> anonymousResponses = List.of(openAllLessons(anonymous, course, anna),
				closeAllLessons(anonymous, course, anna));
		List<Response> csrfResponses = List.of(openAllLessons(withoutCsrf, course, anna),
				closeAllLessons(withoutCsrf, course, anna));
		// and the admin and teacher A each open all lessons of the course "not-a-uuid" for the student "not-a-uuid"
		var adminMalformed = openAllLessons(admin, "not-a-uuid", "not-a-uuid");
		var deactivatedMalformed = openAllLessons(deactivated, "not-a-uuid", "not-a-uuid");

		// then the admin's and the student's responses are 403 FORBIDDEN
		List<Response> forbidden = new ArrayList<>(adminResponses);
		forbidden.addAll(studentResponses);
		for (Response response : forbidden) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and the deactivated teacher's and the client's are 401 UNAUTHENTICATED
		List<Response> unauthenticated = new ArrayList<>(deactivatedResponses);
		unauthenticated.addAll(anonymousResponses);
		for (Response response : unauthenticated) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and teacher B's are 403 CSRF_INVALID
		for (Response response : csrfResponses) {
			response.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		}
		// and for "not-a-uuid" the admin's response is 403 and teacher A's is 401, neither a 404
		adminMalformed.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		deactivatedMalformed.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		// and the access is unchanged
		assertEquals(List.of(new AccessRow(course, anna, lesson, opened)), readAccess());
	}

	@Test
	@DisplayName("[lesson-access/R5-S8] Bulk calls in parallel with single calls, the unassign or a lesson delete give 204 or 404 and leave no orphan access")
	void bulkCallsInParallelWithSingleCallsLeaveNoOrphanAccess() throws Exception {
		// given a logged-in teacher A with a course with 5 lessons, the students "Анна" and "Boris" assigned to it, and the clock fixed
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		List<UUID> lessons = new ArrayList<>();
		for (int i = 1; i <= 5; i++) {
			lessons.add(createLesson(teacherA, course, "Lesson " + i, i));
		}
		UUID anna = teacherStudent(teacherA, "Анна", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Boris", "boris@example.com");
		assignCourse(course, anna);
		assignCourse(course, boris);
		TestClient teacher = loggedInAs("a@example.com");
		UUID deleted = lessons.get(0);

		// when teacher A unassigns "Анна" and opens all lessons for "Анна" at the same time
		List<Callable<Response>> unassignCalls = new ArrayList<>();
		unassignCalls.add(() -> teacher.delete("/api/teacher/courses/" + course + "/students/" + anna));
		unassignCalls.add(() -> openAllLessons(teacher, course, anna));
		unassignCalls.add(() -> closeAllLessons(teacher, course, anna));
		List<Response> unassignResponses = Parallel.run(unassignCalls);
		// and then deletes a lesson of the course while opening all lessons for "Boris", closing all lessons for him and opening and closing single lessons for him at the same time
		List<Callable<Response>> deleteCalls = new ArrayList<>();
		deleteCalls.add(() -> teacher.delete("/api/teacher/courses/" + course + "/lessons/" + deleted));
		deleteCalls.add(() -> openAllLessons(teacher, course, boris));
		deleteCalls.add(() -> closeAllLessons(teacher, course, boris));
		deleteCalls.add(() -> open(teacher, course, boris, deleted));
		deleteCalls.add(() -> open(teacher, course, boris, lessons.get(1)));
		deleteCalls.add(() -> close(teacher, course, boris, lessons.get(2)));
		List<Response> deleteResponses = Parallel.run(deleteCalls);
		long accessAfterDelete = jdbc.sql("select count(*) from lesson_access where lesson_id = :l")
				.param("l", deleted).query(Long.class).single();
		// and finally removes "Boris" while opening all lessons for him and closing all lessons for him at the same time
		List<Callable<Response>> removalCalls = new ArrayList<>();
		removalCalls.add(() -> teacher.delete("/api/teacher/students/" + boris));
		removalCalls.add(() -> openAllLessons(teacher, course, boris));
		removalCalls.add(() -> closeAllLessons(teacher, course, boris));
		List<Response> removalResponses = Parallel.run(removalCalls);

		// then the unassign, the delete and the removal are 204
		unassignResponses.get(0).then().statusCode(204);
		deleteResponses.get(0).then().statusCode(204);
		removalResponses.get(0).then().statusCode(204);
		// and each bulk and single response is 204 or 404 NOT_FOUND and none is a 500
		List<Response> others = new ArrayList<>(unassignResponses.subList(1, unassignResponses.size()));
		others.addAll(deleteResponses.subList(1, deleteResponses.size()));
		others.addAll(removalResponses.subList(1, removalResponses.size()));
		for (Response response : others) {
			assertTrue(response.statusCode() == 204 || response.statusCode() == 404,
					"unexpected status " + response.statusCode());
			if (response.statusCode() == 404) {
				response.then().body("code", equalTo("NOT_FOUND"));
			}
		}
		// and "Анна" is not assigned and has no access in the course
		assertEquals(0, jdbc.sql("select count(*) from course_assignments where student_id = :s")
				.param("s", anna).query(Long.class).single());
		// and the deleted lesson has no access
		assertEquals(0, accessAfterDelete);
		// and no access of "Boris" is stored after his removal
		assertEquals(0, countAccess());
	}
}
