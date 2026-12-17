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

/** lesson-access R6: one lesson for all students of a course. */
class BulkLessonForAllAccessTest extends AnswersReadApiTest {

	private static final String PASSWORD = "teacher-pass-1";

	private static void assertNoContent(List<Response> responses) {
		for (Response response : responses) {
			response.then().statusCode(204).body(emptyOrNullString());
		}
	}

	private List<AccessRow> accessOf(UUID course, UUID lesson) {
		return readAccess().stream()
				.filter(row -> row.courseId().equals(course) && row.lessonId().equals(lesson))
				.toList();
	}

	private static Instant openedAtOf(List<AccessRow> rows, UUID student) {
		return rows.stream().filter(row -> row.studentId().equals(student)).findFirst().orElseThrow().openedAt();
	}

	@Test
	@DisplayName("[lesson-access/R6-S1] Open one lesson for all students, existing ones keep their time, a large course is one call")
	void openOneLessonForAllStudentsExistingOnesKeepTheirTimeALargeCourseIsOneCall() {
		// given a logged-in teacher A with the course "English B1" with the lessons "Greetings" and "Food", the students "Anna", "Борис" and "Вера" assigned to it
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		UUID vera = teacherStudent(teacherA, "Вера", "vera@example.com");
		for (UUID student : List.of(anna, boris, vera)) {
			assignCourse(english, student);
		}
		// and "Greetings" open for "Anna" since a time T, "Food" open for "Борис", the clock fixed at a later time
		Instant earlier = Instant.now(clock);
		createAccess(english, anna, greetings, earlier);
		createAccess(english, boris, food, earlier);
		testClock().advance(Duration.ofHours(1));
		Instant fixed = Instant.now(clock);
		// and teacher A's own student "Дина" assigned to no course, and a course "Maths" with the lesson "Algebra" with "Anna" assigned to it
		UUID dina = teacherStudent(teacherA, "Дина", "dina@example.com");
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		assignCourse(maths, anna);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A opens "Greetings" for all students of "English B1"
		var response = openLessonForAll(teacher, english, greetings);

		// then the response is 204 with an empty body
		response.then().statusCode(204).body(emptyOrNullString());
		// and "Greetings" is open for "Anna" with openedAt T and for "Борис" and "Вера" with the fixed clock value
		List<AccessRow> rows = accessOf(english, greetings);
		assertEquals(Set.of(anna, boris, vera), Set.copyOf(rows.stream().map(AccessRow::studentId).toList()));
		assertEquals(earlier, openedAtOf(rows, anna));
		assertEquals(fixed, openedAtOf(rows, boris));
		assertEquals(fixed, openedAtOf(rows, vera));
		// and "Food" is open only for "Борис"
		assertEquals(List.of(new AccessRow(english, boris, food, earlier)), accessOf(english, food));
		// and "Algebra" is still closed for "Anna", and "Дина" has no access
		assertTrue(accessOf(maths, algebra).isEmpty());
		assertTrue(readAccess().stream().noneMatch(row -> row.studentId().equals(dina)));

		// given also a course with a lesson and 100 assigned students
		UUID big = createCourse(teacherA, "Big course", "en", "en");
		UUID bigLesson = createLesson(teacherA, big, "Lesson", 1);
		for (int i = 1; i <= 100; i++) {
			enrolledStudent(teacherA, big, "Student " + i, "student" + i + "@example.com");
		}
		// when teacher A opens the lesson for all students, and then opens it again
		var first = openLessonForAll(teacher, big, bigLesson);
		testClock().advance(Duration.ofMinutes(1));
		var second = openLessonForAll(teacher, big, bigLesson);

		// then both responses are 204, 100 accesses are stored for that lesson, all with the same openedAt
		assertNoContent(List.of(first, second));
		List<AccessRow> bigRows = accessOf(big, bigLesson);
		assertEquals(100, bigRows.size());
		assertEquals(Set.of(fixed), Set.copyOf(bigRows.stream().map(AccessRow::openedAt).toList()));
	}

	@Test
	@DisplayName("[lesson-access/R6-S2] Close one lesson for all students of one course")
	void closeOneLessonForAllStudentsOfOneCourse() {
		// given a logged-in teacher A with the courses "English B1" (lessons "Greetings" and "Food") and "Maths" (lesson "Algebra")
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		// and the students "Anna" and "Борис" assigned to both, all lessons open for both except "Greetings" closed for "Борис"
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		for (UUID student : List.of(anna, boris)) {
			assignCourse(english, student);
			assignCourse(maths, student);
			createAccess(english, student, food);
			createAccess(maths, student, algebra);
		}
		createAccess(english, anna, greetings);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A closes "Greetings" for all students of "English B1", and then closes it again
		var first = closeLessonForAll(teacher, english, greetings);
		var second = closeLessonForAll(teacher, english, greetings);

		// then both responses are 204 with an empty body
		assertNoContent(List.of(first, second));
		// and "Greetings" is closed for both, "Food" and "Algebra" are still open for both
		assertEquals(Set.of(key(english, anna, food), key(english, boris, food), key(maths, anna, algebra),
				key(maths, boris, algebra)), accessKeys());
	}

	@Test
	@DisplayName("[lesson-access/R6-S3] Closing keeps the answers and reopening shows them")
	void closingKeepsTheAnswersAndReopeningShowsThem() {
		// given a logged-in teacher A with a course with a lesson with an item, the students "Анна" and "Boris" assigned to it with saved answers, and the lesson open for both
		Open open = openGapFill("Анна", "anna@example.com", gap("cat"));
		UUID boris = anotherOpenStudent(open, "Boris", "boris@example.com");
		createAnswer(open.student(), open.item(), "correct", "[\"cat\"]");
		createAnswer(boris, open.item(), "correct", "[\"cat\"]");
		TestClient teacher = loggedInAs("a@example.com");
		TestClient anna = loggedInAs("anna@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");

		// when teacher A closes the lesson for all students and then opens it again
		var closed = closeLessonForAll(teacher, open.course(), open.lesson());
		long answersAfterClose = countAnswers();
		var reopened = openLessonForAll(teacher, open.course(), open.lesson());

		// then both responses are 204
		assertNoContent(List.of(closed, reopened));
		// and both answers are stored after the close
		assertEquals(2, answersAfterClose);
		// and after the reopen each student reads their answer again
		for (TestClient student : List.of(anna, borisClient)) {
			JsonNode entries = okEntries(studentReads(student, open.course(), open.lesson()), 1);
			assertEquals(open.item().toString(), entries.get(0).get("itemId").asString());
			assertEquals("correct", entries.get(0).get("result").asString());
			assertEquals(strings("cat"), entries.get(0).get("answer"));
		}
	}

	@Test
	@DisplayName("[lesson-access/R6-S4] Closing removes the students from a live session of that lesson")
	void closingRemovesTheStudentsFromALiveSessionOfThatLesson() {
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

		// when teacher A closes "Greetings" for all students
		var response = closeLessonForAll(teacher, course, greetings);

		// then the response is 204
		response.then().statusCode(204);
		// and neither is a participant any more
		assertEquals(Set.of(), participantsOf(session));
		// and "Food" is still open for both
		assertEquals(Set.of(key(course, anna, food), key(course, boris, food)), accessKeys());
		// and the live session is still running
		assertTrue(isRunning(session));
	}

	@Test
	@DisplayName("[lesson-access/R6-S5] A course without assigned students gives 204 and changes nothing")
	void aCourseWithoutAssignedStudentsGives204AndChangesNothing() {
		// given a logged-in teacher A with a course with a lesson and no assigned students
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID empty = createCourse(teacherA, "Empty", "en", "en");
		UUID emptyLesson = createLesson(teacherA, empty, "Greetings", 1);
		// and teacher A's own student "Anna" assigned to no course
		teacherStudent(teacherA, "Anna", "anna@example.com");
		// and another course with the lesson open for a student
		UUID other = createCourse(teacherA, "English B1", "en", "en");
		UUID food = createLesson(teacherA, other, "Food", 1);
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		assignCourse(other, boris);
		createAccess(other, boris, food);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A opens and then closes the lesson for all students of the empty course
		var opened = openLessonForAll(teacher, empty, emptyLesson);
		var closed = closeLessonForAll(teacher, empty, emptyLesson);

		// then both responses are 204 with an empty body
		assertNoContent(List.of(opened, closed));
		// and the other course's access is unchanged, and no access is stored for the empty course
		assertEquals(Set.of(key(other, boris, food)), accessKeys());
		assertEquals(1, countAccess());
	}

	@Test
	@DisplayName("[lesson-access/R6-S6] Another teacher's, unknown, malformed and mismatched ids are not found")
	void anotherTeachersUnknownMalformedAndMismatchedIdsAreNotFound() {
		// given teacher A logged in with the courses "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra") with "Anna" assigned to "English B1" and "Greetings" open for her
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(english, anna);
		createAccess(english, anna, greetings);
		// and teacher B's course "Грамматика" with the lesson "Глагол" and the student "Борис" assigned to it with "Глагол" open for him
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID verb = createLesson(teacherB, grammar, "Глагол", 1);
		UUID boris = teacherStudent(teacherB, "Борис", "boris@example.com");
		assignCourse(grammar, boris);
		createAccess(grammar, boris, verb);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A opens and closes "Глагол" and "Greetings" in "Грамматика", "Greetings" in an unknown course and in the course "not-a-uuid", and in "English B1" the lesson "Algebra" of her other course, the lesson "Глагол" of teacher B, an unknown lesson id and the lesson id "not-a-uuid"
		List<Response> responses = new ArrayList<>();
		List<Object[]> targets = List.of(
				new Object[] { grammar, verb },
				new Object[] { grammar, greetings },
				new Object[] { UUID.randomUUID(), greetings },
				new Object[] { "not-a-uuid", greetings },
				new Object[] { english, algebra },
				new Object[] { english, verb },
				new Object[] { english, UUID.randomUUID() },
				new Object[] { english, "not-a-uuid" });
		for (Object[] target : targets) {
			responses.add(openLessonForAll(teacher, target[0], target[1]));
			responses.add(closeLessonForAll(teacher, target[0], target[1]));
		}

		// then all responses are 404 NOT_FOUND with no errors property, none contains the names
		assertEquals(16, responses.size());
		for (Response response : responses) {
			assertNotFound(response);
			response.then()
					.body(not(containsString("Борис")))
					.body(not(containsString("Грамматика")))
					.body(not(containsString("Глагол")))
					.body(not(containsString("Algebra")));
		}
		// and the accesses of "Anna" and "Борис" are unchanged and no other access is stored
		assertEquals(Set.of(key(english, anna, greetings), key(grammar, boris, verb)), accessKeys());
		assertEquals(2, countAccess());
	}

	@Test
	@DisplayName("[lesson-access/R6-S7] Only active teachers change access, and a role or session error comes before a malformed id")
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

		// when the admin, the student, teacher A and the client each open and each close the lesson for all students, teacher B does so without a CSRF token
		List<Response> adminResponses = List.of(openLessonForAll(admin, course, lesson),
				closeLessonForAll(admin, course, lesson));
		List<Response> studentResponses = List.of(openLessonForAll(student, course, lesson),
				closeLessonForAll(student, course, lesson));
		List<Response> deactivatedResponses = List.of(openLessonForAll(deactivated, course, lesson),
				closeLessonForAll(deactivated, course, lesson));
		List<Response> anonymousResponses = List.of(openLessonForAll(anonymous, course, lesson),
				closeLessonForAll(anonymous, course, lesson));
		List<Response> csrfResponses = List.of(openLessonForAll(withoutCsrf, course, lesson),
				closeLessonForAll(withoutCsrf, course, lesson));
		// and the admin and teacher A each open the lesson "not-a-uuid" of the course "not-a-uuid" for all students
		var adminMalformed = openLessonForAll(admin, "not-a-uuid", "not-a-uuid");
		var deactivatedMalformed = openLessonForAll(deactivated, "not-a-uuid", "not-a-uuid");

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
	@DisplayName("[lesson-access/R6-S8] Bulk calls in parallel with single calls, the unassign or the lesson delete give 204 or 404 and leave no orphan access")
	void bulkCallsInParallelWithSingleCallsLeaveNoOrphanAccess() throws Exception {
		// given a logged-in teacher A with a course with 2 lessons and 5 assigned students, and the clock fixed
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID first = createLesson(teacherA, course, "Greetings", 1);
		UUID second = createLesson(teacherA, course, "Food", 2);
		List<UUID> students = new ArrayList<>();
		for (int i = 1; i <= 5; i++) {
			students.add(enrolledStudent(teacherA, course, "Student " + i, "student" + i + "@example.com"));
		}
		TestClient teacher = loggedInAs("a@example.com");
		UUID unassigned = students.get(2);

		// when teacher A deletes one lesson while opening it for all students, closing it for all students and opening and closing it for single students at the same time
		List<Callable<Response>> deleteCalls = new ArrayList<>();
		deleteCalls.add(() -> teacher.delete("/api/teacher/courses/" + course + "/lessons/" + first));
		deleteCalls.add(() -> openLessonForAll(teacher, course, first));
		deleteCalls.add(() -> closeLessonForAll(teacher, course, first));
		deleteCalls.add(() -> open(teacher, course, students.get(0), first));
		deleteCalls.add(() -> close(teacher, course, students.get(1), first));
		List<Response> deleteResponses = Parallel.run(deleteCalls);
		long accessToDeleted = jdbc.sql("select count(*) from lesson_access where lesson_id = :l")
				.param("l", first).query(Long.class).single();
		// and then unassigns one student while opening the other lesson for all students and closing it for all students at the same time
		List<Callable<Response>> unassignCalls = new ArrayList<>();
		unassignCalls.add(() -> teacher.delete("/api/teacher/courses/" + course + "/students/" + unassigned));
		unassignCalls.add(() -> openLessonForAll(teacher, course, second));
		unassignCalls.add(() -> closeLessonForAll(teacher, course, second));
		List<Response> unassignResponses = Parallel.run(unassignCalls);

		// then the delete and the unassign are 204
		deleteResponses.get(0).then().statusCode(204);
		unassignResponses.get(0).then().statusCode(204);
		// and each bulk and single response is 204 or 404 NOT_FOUND and none is a 500
		List<Response> others = new ArrayList<>(deleteResponses.subList(1, deleteResponses.size()));
		others.addAll(unassignResponses.subList(1, unassignResponses.size()));
		for (Response response : others) {
			assertTrue(response.statusCode() == 204 || response.statusCode() == 404,
					"unexpected status " + response.statusCode());
			if (response.statusCode() == 404) {
				response.then().body("code", equalTo("NOT_FOUND"));
			}
		}
		// and the deleted lesson has no access
		assertEquals(0, accessToDeleted);
		// and the unassigned student has no access in the course
		assertTrue(readAccess().stream().noneMatch(row -> row.studentId().equals(unassigned)));
	}
}
