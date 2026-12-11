package com.teachdash.lessons.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.lessons.support.LessonCopyApiTest;

/** content-copy R2: another teacher's ends and input errors (R2-S1, R2-S2). */
class CopyLessonRefusalTest extends LessonCopyApiTest {

	@Test
	@DisplayName("[content-copy/R2-S1] Another teacher's target course or source lesson is not found")
	void anotherTeachersTargetCourseOrSourceLessonIsNotFound() {
		// given teacher A with the course "English B1" and the lesson "Mine", and teacher B with the course "Course of B" and the lesson "Secret of B" with a part and an item with media
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID b1 = createCourse(teacherA, "English B1", "en", "en");
		UUID mine = createLesson(teacherA, b1, "Mine", 1);
		UUID courseOfB = createCourse(teacherB, "Course of B", "en", "en");
		UUID secret = createLesson(teacherB, courseOfB, "Secret of B", 1);
		UUID part = createPart(teacherB, secret, "Secret part", 1);
		var file = storedFile(teacherB, 100, GRACE.plusDays(1));
		imageItem(teacherB, part, file.id(), 1);
		long lessonsBefore = countRows("lessons");
		long partsBefore = countRows("parts");
		long itemsBefore = countRows("items");
		long mediaLinksBefore = countRows("item_media");
		var teacher = loggedInAs("a@example.com");

		// when teacher A copies "Mine" into "Course of B", "Secret of B" into "English B1" and into "Course of B", "Mine" into an unknown course, an unknown lesson into "English B1", and "Mine" into the course id "not-a-uuid"
		List<Response> responses = List.of(
				copy(teacher, courseOfB, mine),
				copy(teacher, b1, secret),
				copy(teacher, courseOfB, secret),
				copy(teacher, UUID.randomUUID(), mine),
				copy(teacher, b1, UUID.randomUUID()),
				copy(teacher, "not-a-uuid", mine));

		// then every response is 404 NOT_FOUND with no errors property
		for (Response response : responses) {
			response.then().statusCode(404)
					.body("code", equalTo("NOT_FOUND"))
					.body("$", not(hasKey("errors")))
					// and no body contains the foreign or own titles
					.body(not(containsString("Course of B")))
					.body(not(containsString("Secret of B")))
					.body(not(containsString("Mine")));
		}
		// and no lesson, part, item or media reference is created
		assertEquals(lessonsBefore, countRows("lessons"));
		assertEquals(partsBefore, countRows("parts"));
		assertEquals(itemsBefore, countRows("items"));
		assertEquals(mediaLinksBefore, countRows("item_media"));
	}

	@Test
	@DisplayName("[content-copy/R2-S2] Input errors")
	void inputErrors() {
		// given a logged-in teacher A with the course "English B1" and the lesson "Mine"
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID mine = createLesson(teacherA, course, "Mine", 1);
		var teacher = loggedInAs("a@example.com");
		Map<String, Object> nullId = new HashMap<>();
		nullId.put("sourceLessonId", null);

		// when teacher A copies with {}, with a null id, with "abc", with the uppercase form of a valid id, with the number 123 and with no body
		var empty = teacher.post(copyPath(course), Map.of());
		var nulled = teacher.post(copyPath(course), nullId);
		var abc = teacher.post(copyPath(course), Map.of("sourceLessonId", "abc"));
		var uppercase = teacher.post(copyPath(course), Map.of("sourceLessonId", mine.toString().toUpperCase()));
		var number = teacher.post(copyPath(course), Map.of("sourceLessonId", 123));
		var noBody = teacher.post(copyPath(course));

		// then the first and the second are 400 VALIDATION_FAILED with REQUIRED
		for (Response response : List.of(empty, nulled)) {
			response.then().statusCode(400)
					.body("code", equalTo("VALIDATION_FAILED"))
					.body("errors", equalTo(List.of(error("REQUIRED"))));
		}
		// and the third and the fourth are INVALID_FORMAT
		for (Response response : List.of(abc, uppercase)) {
			response.then().statusCode(400)
					.body("code", equalTo("VALIDATION_FAILED"))
					.body("errors", equalTo(List.of(error("INVALID_FORMAT"))));
		}
		// and the fifth is INVALID_TYPE
		number.then().statusCode(400)
				.body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(error("INVALID_TYPE"))));
		// and the sixth is 400 MALFORMED_REQUEST with no errors property
		noBody.then().statusCode(400)
				.body("code", equalTo("MALFORMED_REQUEST"))
				.body("$", not(hasKey("errors")));
		// and "English B1" still has one lesson
		assertEquals(1, countLessons(course));
	}

	private static Map<String, String> error(String code) {
		return Map.of("field", "sourceLessonId", "code", code);
	}
}
