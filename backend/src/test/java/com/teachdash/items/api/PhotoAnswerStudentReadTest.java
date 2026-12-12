package com.teachdash.items.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.studentcontent.support.StudentContentApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** item-photo-answer R1-S7, the lesson read of a student. */
class PhotoAnswerStudentReadTest extends StudentContentApiTest {

	private static List<String> names(JsonNode node) {
		List<String> names = new ArrayList<>();
		node.propertyNames().forEach(names::add);
		return names;
	}

	@Test
	@DisplayName("[item-photo-answer/R1-S7] The student view keeps the prompt and the photo limit and nothing else")
	void theLessonReadShowsThePromptAndThePhotoLimit() {
		// given a logged-in student with a lesson open for them that holds both photo-answer items
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID anna = assignedStudent(teacher, course, "Anna", "anna@example.com");
		UUID lesson = createLesson(teacher, course, "Homework", 1);
		UUID part = createPart(teacher, lesson, "Writing", 1);
		createItem(teacher, part, "photo-answer", "{\"prompt\":\"Photograph it.\",\"maxPhotos\":3}", 1, "English");
		createItem(teacher, part, "photo-answer", "{\"prompt\":\"Сфотографируйте «ёлку».\",\"maxPhotos\":5}", 2,
				"Русский");
		createAccess(course, anna, lesson);
		TestClient student = loggedInAs("anna@example.com");

		// when the student reads the lesson
		Response response = read(student, course, lesson);

		// then the response is 200 with the content of each item exactly the prompt and the photo limit
		response.then().statusCode(200);
		JsonNode items = tree(response).get("parts").get(0).get("items");
		assertEquals(2, items.size());
		JsonNode english = items.get(0).get("content");
		assertEquals(List.of("prompt", "maxPhotos"), names(english));
		assertEquals("Photograph it.", english.get("prompt").asString());
		assertEquals(3, english.get("maxPhotos").asInt());
		JsonNode russian = items.get(1).get("content");
		assertEquals(List.of("prompt", "maxPhotos"), names(russian));
		assertEquals("Сфотографируйте «ёлку».", russian.get("prompt").asString());
		assertEquals(5, russian.get("maxPhotos").asInt());
		// and there is no other key such as mediaId
		response.then().body(not(containsString("mediaId")));
	}
}
