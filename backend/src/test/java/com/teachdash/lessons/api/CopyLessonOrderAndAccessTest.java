package com.teachdash.lessons.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.stream.IntStream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.lessons.support.LessonCopyApiTest;
import com.teachdash.support.Parallel;

/** content-copy R2: check order, access and parallel copies (R2-S6 to R2-S8). */
class CopyLessonOrderAndAccessTest extends LessonCopyApiTest {

	@Test
	@DisplayName("[content-copy/R2-S6] The checks run in the documented order")
	void theChecksRunInTheDocumentedOrder() {
		// given teacher A with the full course "Full" (en, en), the course "Литература" (ru, no target) with "Mine", and teacher B with "Secret of B"
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID full = createCourse(teacherA, "Full", "en", "en");
		for (int i = 1; i <= 100; i++) {
			createLesson(teacherA, full, "Lesson " + i, i);
		}
		UUID literature = createCourse(teacherA, "Литература", "ru", null);
		UUID mine = createLesson(teacherA, literature, "Mine", 1);
		UUID courseOfB = createCourse(teacherB, "Course of B", "en", "en");
		UUID secret = createLesson(teacherB, courseOfB, "Secret of B", 1);
		var teacher = loggedInAs("a@example.com");

		// when teacher A copies "Mine" into "Full", "Secret of B" into "Full", and a body {} into "Full"
		var mismatch = copy(teacher, full, mine);
		var foreign = copy(teacher, full, secret);
		var empty = teacher.post(copyPath(full), Map.of());

		// then the responses are 409 LANGUAGE_PAIR_MISMATCH, 404 NOT_FOUND and 400 VALIDATION_FAILED with REQUIRED
		mismatch.then().statusCode(409).body("code", equalTo("LANGUAGE_PAIR_MISMATCH"));
		foreign.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
		empty.then().statusCode(400)
				.body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(Map.of("field", "sourceLessonId", "code", "REQUIRED"))));
	}

	@Test
	@DisplayName("[content-copy/R2-S7] Roles, CSRF and a deactivated teacher")
	void rolesCsrfAndADeactivatedTeacher() {
		// given a course and a lesson of teacher A, a logged-in student, an admin, and a deactivated teacher with a valid session
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Mine", 1);
		createStudent("student@example.com", STUDENT_PASSWORD);
		var student = loggedInAs("student@example.com");
		var admin = loggedInAdmin();
		UUID deactivatedTeacher = createTeacher("gone@example.com", TEACHER_PASSWORD);
		UUID ownCourse = createCourse(deactivatedTeacher, "Own", "en", "en");
		UUID ownLesson = createLesson(deactivatedTeacher, ownCourse, "Own lesson", 1);
		var deactivated = loggedInAs("gone@example.com");
		jdbc.sql("update users set active = false where email = 'gone@example.com'").update();
		var anonymous = newClient();
		var withoutCsrf = loggedInAs("a@example.com").withoutCsrfHeader();
		var teacher = loggedInAs("a@example.com");
		long lessonsBefore = countRows("lessons");

		// when the student, the admin and an unauthenticated caller each copy the lesson, teacher A copies without the token, and the deactivated teacher copies their own lesson
		var studentResponse = copy(student, course, lesson);
		var adminResponse = copy(admin, course, lesson);
		var anonymousResponse = copy(anonymous, course, lesson);
		var csrfResponse = copy(withoutCsrf, course, lesson);
		var deactivatedResponse = copy(deactivated, ownCourse, ownLesson);

		// then the student and the admin responses are 403
		studentResponse.then().statusCode(403);
		adminResponse.then().statusCode(403);
		// and the unauthenticated one is 401
		anonymousResponse.then().statusCode(401);
		// and the one without the token is 403
		csrfResponse.then().statusCode(403);
		// and the deactivated teacher's is 401
		deactivatedResponse.then().statusCode(401);
		// and no lesson is created in any course
		assertEquals(lessonsBefore, countRows("lessons"));
		// and the same copy by teacher A with the token is 201, so the refusals came from the checks and not from a missing endpoint
		copy(teacher, course, lesson).then().statusCode(201);
	}

	@Test
	@DisplayName("[content-copy/R2-S8] Parallel copies into a course one below the limit")
	void parallelCopiesIntoACourseOneBelowTheLimit() throws Exception {
		// given teacher A with "Almost full" holding 99 lessons and "Mine" with a part and an item in "Other" of the same pair
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID almostFull = createCourse(teacherA, "Almost full", "en", "en");
		UUID other = createCourse(teacherA, "Other", "en", "en");
		for (int i = 1; i <= 99; i++) {
			createLesson(teacherA, almostFull, "Lesson " + i, i);
		}
		UUID mine = createLesson(teacherA, other, "Mine", 1);
		UUID part = createPart(teacherA, mine, "Part", 1);
		createItem(teacherA, part, "free-text", null, "{\"prompt\": \"Write.\"}", 1, 1);
		var clientA = loggedInAs("a@example.com");

		// when teacher A sends two copies of "Mine" into "Almost full" at the same time
		List<Callable<Response>> calls = new ArrayList<>();
		for (int i = 0; i < 2; i++) {
			var client = clientA.snapshot();
			calls.add(() -> copy(client, almostFull, mine));
		}
		List<Response> responses = Parallel.run(calls);

		// then one response is 201 with position 100 and the other is 409 LESSON_LIMIT_REACHED
		List<Response> created = responses.stream().filter(r -> r.statusCode() == 201).toList();
		List<Response> refused = responses.stream().filter(r -> r.statusCode() == 409).toList();
		assertEquals(1, created.size(), responses.stream().map(Response::asString).toList().toString());
		assertEquals(1, refused.size());
		created.get(0).then().body("position", equalTo(100));
		refused.get(0).then().body("code", equalTo("LESSON_LIMIT_REACHED"));
		// and "Almost full" has 100 lessons with the distinct positions 1..100
		assertEquals(100, countLessons(almostFull));
		assertEquals(IntStream.rangeClosed(1, 100).boxed().toList(), lessonPositions(almostFull));
		// and exactly one new lesson with one part and one item exists
		assertEquals(2, countRows("parts"));
		assertEquals(2, countRows("items"));
	}
}
