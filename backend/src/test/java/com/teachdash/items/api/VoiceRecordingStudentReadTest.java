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

/** item-voice-recording R1-S7, the lesson read of a student. */
class VoiceRecordingStudentReadTest extends StudentContentApiTest {

	private static List<String> names(JsonNode node) {
		List<String> names = new ArrayList<>();
		node.propertyNames().forEach(names::add);
		return names;
	}

	@Test
	@DisplayName("[item-voice-recording/R1-S7] The student view keeps the prompt, the text and the time limit, and shows no text that is absent")
	void theLessonReadShowsThePromptTheTextAndTheTimeLimit() {
		// given a logged-in student with a lesson open for them that holds both voice-recording items
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID anna = assignedStudent(teacher, course, "Anna", "anna@example.com");
		UUID lesson = createLesson(teacher, course, "Speaking", 1);
		UUID part = createPart(teacher, lesson, "Read aloud", 1);
		createItem(teacher, part, "voice-recording",
				"{\"prompt\":\"Read.\",\"text\":\"The cat sat.\",\"timeLimitSeconds\":60}", 1, "English");
		createItem(teacher, part, "voice-recording",
				"{\"prompt\":\"Прочитайте «ёлку».\",\"timeLimitSeconds\":180}", 2, "Русский");
		createAccess(course, anna, lesson);
		TestClient student = loggedInAs("anna@example.com");

		// when the student reads the lesson
		Response response = read(student, course, lesson);

		// then the response is 200 with the content of each item exactly as the student view lists it
		response.then().statusCode(200);
		JsonNode items = tree(response).get("parts").get(0).get("items");
		assertEquals(2, items.size());
		JsonNode english = items.get(0).get("content");
		assertEquals(List.of("prompt", "text", "timeLimitSeconds"), names(english));
		assertEquals("Read.", english.get("prompt").asString());
		assertEquals("The cat sat.", english.get("text").asString());
		assertEquals(60, english.get("timeLimitSeconds").asInt());
		JsonNode russian = items.get(1).get("content");
		assertEquals(List.of("prompt", "timeLimitSeconds"), names(russian));
		assertEquals("Прочитайте «ёлку».", russian.get("prompt").asString());
		assertEquals(180, russian.get("timeLimitSeconds").asInt());
		// and there is no other key such as mediaId
		response.then().body(not(containsString("mediaId")));
	}
}
