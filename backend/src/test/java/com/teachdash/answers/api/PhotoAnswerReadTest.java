package com.teachdash.answers.api;

import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.answers.support.PhotoAnswersApiTest;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.media.support.PhotoFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** item-photo-answer R2-S6: who reads the photos of an answer, through GET /api/media/{id}. */
class PhotoAnswerReadTest extends PhotoAnswersApiTest {

	private static byte[] photo(int size) {
		byte[] bytes = PhotoFixtures.jpegWithExif(size);
		for (int i = 80; i < size; i++) {
			bytes[i] = (byte) (i * 31);
		}
		return bytes;
	}

	private static Response get(TestClient client, Row file, String... header) {
		String path = "/api/media/" + file.id();
		return header.length == 0 ? client.get(path) : client.get(path, Map.of(header[0], header[1]));
	}

	private static void assertMediaHidden(Response response) {
		response.then().statusCode(404)
				.body("code", org.hamcrest.Matchers.equalTo("NOT_FOUND"))
				.body("$", not(hasKey("errors")));
		assertNull(response.header("ETag"));
	}

	private static void assertSafeHeaders(Response response, Row file) {
		assertEquals("image/jpeg", response.header("Content-Type"));
		assertEquals("nosniff", response.header("X-Content-Type-Options"));
		assertEquals("sandbox; default-src 'none'", response.header("Content-Security-Policy"));
		assertEquals("private, no-cache", response.header("Cache-Control"));
		assertEquals("\"" + file.sha256() + "\"", response.header("ETag"));
		assertEquals("inline", response.header("Content-Disposition"));
	}

	@Test
	@DisplayName("[item-photo-answer/R2-S6] The student and the teacher read the photos, nobody else does")
	void theStudentAndTheTeacherReadThePhotosNobodyElseDoes() {
		// given teacher A with the students Anna and Борис, Anna's answer to a photo-answer item linking a JPEG F1 of 3000 bytes and a PNG F2
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen anna = openVoiceLesson(teacherA, "English B1", "en", "en", "Anna", "anna@example.com");
		anotherVoiceStudent(anna, "Борис", "boris@example.com");
		UUID item = photoItem(teacherA, anna.part(), 1, 3);
		byte[] bytes = photo(3000);
		Row f1 = files().createImage(anna.student(), teacherA, bytes, "image/jpeg");
		Row f2 = files().createImage(anna.student(), teacherA, PhotoFixtures.png(500), "image/png");
		files().photoAnswer(anna.student(), item, List.of(f1.id(), f2.id()));
		files().link(anna.student(), item, f1.id());
		files().link(anna.student(), item, f2.id());
		// and a student Вера and a teacher B, an admin, and a client with no session
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		openVoiceLesson(teacherB, "Грамматика", "ru", null, "Вера", "vera@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient teacherAClient = loggedInAs("a@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");
		TestClient veraClient = loggedInAs("vera@example.com");
		TestClient teacherBClient = loggedInAs("b@example.com");
		TestClient admin = loggedInAdmin();
		TestClient anonymous = newClient();

		// when Anna and teacher A request GET /api/media/{F1} (also with Range: bytes=100-199)
		Response annaWhole = get(annaClient, f1);
		Response annaRange = get(annaClient, f1, "Range", "bytes=100-199");
		Response teacherWhole = get(teacherAClient, f1);
		Response teacherRange = get(teacherAClient, f1, "Range", "bytes=100-199");
		// and Борис, Вера, teacher B and the admin request it, and the client with no session requests it
		List<Response> hidden = List.of(get(borisClient, f1), get(veraClient, f1), get(teacherBClient, f1),
				get(admin, f1));
		Response noSession = get(anonymous, f1);
		// and then teacher A removes Anna from their students and requests F1 again
		teacherAClient.delete("/api/teacher/students/" + anna.student()).then().statusCode(204);
		Response teacherAfter = get(teacherAClient, f1);
		Response annaAfter = get(annaClient, f1);

		// then Anna's and teacher A's responses are 200 with the whole stored bytes and the safe headers
		for (Response whole : List.of(annaWhole, teacherWhole)) {
			assertEquals(200, whole.statusCode());
			assertArrayEquals(bytes, whole.asByteArray());
			assertSafeHeaders(whole, f1);
		}
		// and 206 with the bytes 100 to 199
		for (Response range : List.of(annaRange, teacherRange)) {
			assertEquals(206, range.statusCode());
			assertArrayEquals(Arrays.copyOfRange(bytes, 100, 200), range.asByteArray());
			assertSafeHeaders(range, f1);
		}
		// and Борис, Вера, teacher B and the admin get 404 NOT_FOUND with no ETag and bodies equal apart from instance
		for (Response response : hidden) {
			assertMediaHidden(response);
			assertEquals(bodyOf(hidden.get(0)), bodyOf(response));
		}
		// and the client with no session gets 401 UNAUTHENTICATED
		noSession.then().statusCode(401).body("code", org.hamcrest.Matchers.equalTo("UNAUTHENTICATED"));
		// and after the removal teacher A gets 404 while Anna still gets 200
		assertMediaHidden(teacherAfter);
		assertEquals(200, annaAfter.statusCode());
		assertArrayEquals(bytes, annaAfter.asByteArray());
	}
}
