package com.teachdash.admincontent.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** admin-content R2. */
class AdminLessonListTest extends AdminContentApiTest {

	@Test
	@DisplayName("[admin-content/R2-S1] The lessons are listed by position, in en and ru")
	void theLessonsAreListedByPosition() {
		// given a logged-in admin and teacher A with three courses, one with lessons at positions 2 and 1, one with a Cyrillic lesson and one empty
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		createLesson(teacherA, english, "Food", 2);
		createLesson(teacherA, english, "Greetings", 1);
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		createLesson(teacherA, literature, "Басни Крылова", 1);
		UUID empty = createCourse(teacherA, "Empty", "en", null);
		TestClient admin = loggedInAdmin();

		// when the admin lists the lessons of each course under teacher A
		Response englishResponse = admin.get(lessons(teacherA, english));
		Response literatureResponse = admin.get(lessons(teacherA, literature));
		Response emptyResponse = admin.get(lessons(teacherA, empty));

		// then the responses are 200 with "Greetings" then "Food", with "Басни Крылова", and with []
		englishResponse.then().statusCode(200);
		literatureResponse.then().statusCode(200);
		emptyResponse.then().statusCode(200);
		JsonNode englishBody = tree(englishResponse);
		JsonNode literatureBody = tree(literatureResponse);
		JsonNode emptyBody = tree(emptyResponse);
		assertEquals(List.of("Greetings", "Food"), titles(englishBody));
		assertEquals(List.of("Басни Крылова"), titles(literatureBody));
		assertTrue(emptyBody.isArray());
		assertEquals(0, emptyBody.size());
		// and each element has exactly the lesson properties
		englishBody.forEach(lesson -> assertFields(LESSON_FIELDS, lesson));
		literatureBody.forEach(lesson -> assertFields(LESSON_FIELDS, lesson));
	}

	@Test
	@DisplayName("[admin-content/R2-S2] An unknown, malformed or foreign course is not found")
	void anUnknownMalformedOrForeignCourseIsNotFound() {
		// given a logged-in admin, teacher A with the course "English B1" and teacher B with the course "Грамматика" with the lesson "Падежи"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		createCourse(teacherA, "English B1", "en", "en");
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		createLesson(teacherB, grammar, "Падежи", 1);
		TestClient admin = loggedInAdmin();

		// when the admin lists the lessons of an unknown course uuid, of "not-a-uuid" and of "Грамматика", all under teacher A
		List<Response> responses = List.of(
				admin.get(lessons(teacherA, UUID.randomUUID())),
				admin.get(lessons(teacherA, "not-a-uuid")),
				admin.get(lessons(teacherA, grammar)));

		// then all three responses are 404 NOT_FOUND without errors, equal apart from instance, none containing "Падежи"
		assertUniformNotFound(responses, "Падежи");
	}
}
