package com.teachdash.media.api;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.media.support.AnswerFiles;
import com.teachdash.media.support.MediaApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** media-files R3: an admin reads a library file that an item of the file's own teacher references (R3-S26 to R3-S28). */
class AdminMediaReadTest extends MediaApiTest {

	private static final String MEDIA = "/api/media/";

	private static byte[] randomBytes(int size, long seed) {
		byte[] bytes = new byte[size];
		new Random(seed).nextBytes(bytes);
		return bytes;
	}

	/** A lesson of the teacher with one part and an item of the type for the file, linked as the item API links it. */
	private UUID itemWithFile(UUID teacher, UUID course, String lessonTitle, String type, MediaRow file) {
		UUID lesson = createLesson(teacher, course, lessonTitle, 1);
		UUID part = createPart(teacher, lesson, "Часть", 1);
		UUID item = createItem(teacher, part, type, "{\"mediaId\":\"" + file.id() + "\"}", 1);
		linkMedia(item, file.id());
		return item;
	}

	private void linkMedia(UUID item, UUID media) {
		jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
				.param("item", item).param("media", media).update();
	}

	private static Response get(TestClient client, MediaRow file, String headerName, String headerValue) {
		return client.get(MEDIA + file.id(), Map.of(headerName, headerValue));
	}

	private static String quoted(MediaRow file) {
		return "\"" + file.sha256() + "\"";
	}

	private static void assertSafeHeaders(Response response, MediaRow file) {
		assertEquals(file.contentType(), response.header("Content-Type"));
		assertEquals("nosniff", response.header("X-Content-Type-Options"));
		assertEquals("sandbox; default-src 'none'", response.header("Content-Security-Policy"));
		assertEquals("private, no-cache", response.header("Cache-Control"));
		assertEquals(quoted(file), response.header("ETag"));
		assertEquals("inline", response.header("Content-Disposition"));
		assertEquals("bytes", response.header("Accept-Ranges"));
		assertNull(response.header("Pragma"));
		assertNull(response.header("Expires"));
		assertNull(response.header("Content-Encoding"));
	}

	private static Map<String, Object> withoutInstance(Response response) {
		Map<String, Object> body = new HashMap<>(response.jsonPath().getMap("$"));
		body.remove("instance");
		return body;
	}

	@Test
	@DisplayName("[media-files/R3-S26] An admin reads a library file that an item uses, with Range and ETag")
	void adminReadsFileThatAnItemUses() {
		// given teacher A with the lesson "Greetings" with an image item for a PNG F1 and an audio item for an MP3 F2
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		byte[] bytes1 = randomBytes(3000, 1);
		byte[] bytes2 = randomBytes(5000, 2);
		MediaRow f1 = createImageFile(teacherA, bytes1, "image/png");
		MediaRow f2 = createAudioFile(teacherA, bytes2, "audio/mpeg");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID part = createPart(teacherA, lesson, "Part", 1);
		linkMedia(createItem(teacherA, part, "image", "{\"mediaId\":\"" + f1.id() + "\"}", 1), f1.id());
		linkMedia(createItem(teacherA, part, "audio", "{\"mediaId\":\"" + f2.id() + "\"}", 2), f2.id());
		// and a library file F3 of teacher B used by an item of teacher B's lesson "Падежи"
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		byte[] bytes3 = randomBytes(2000, 3);
		MediaRow f3 = createImageFile(teacherB, bytes3, "image/png");
		UUID courseB = createCourse(teacherB, "Русский язык", "ru", "ru");
		itemWithFile(teacherB, courseB, "Падежи", "image", f3);
		// and a logged-in admin
		TestClient admin = loggedInAdmin();

		// when the admin requests F1 with If-None-Match of its ETag, F1 without it, F2 with a Range and F3
		Response notModified = get(admin, f1, "If-None-Match", quoted(f1));
		Response whole = admin.get(MEDIA + f1.id());
		Response range = get(admin, f2, "Range", "bytes=100-199");
		Response other = admin.get(MEDIA + f3.id());

		// then the first is 304 with the ETag of F1 and Cache-Control
		assertEquals(304, notModified.statusCode());
		assertEquals(quoted(f1), notModified.header("ETag"));
		assertEquals("private, no-cache", notModified.header("Cache-Control"));
		// and the second is 200 with the stored bytes and the headers of R3-S1
		assertEquals(200, whole.statusCode());
		assertArrayEquals(bytes1, whole.asByteArray());
		assertSafeHeaders(whole, f1);
		// and the third is 206 with the bytes 100 to 199, Content-Range and the safe headers
		assertEquals(206, range.statusCode());
		assertArrayEquals(Arrays.copyOfRange(bytes2, 100, 200), range.asByteArray());
		assertEquals("bytes 100-199/5000", range.header("Content-Range"));
		assertSafeHeaders(range, f2);
		// and the fourth is 200 with the bytes of F3
		assertEquals(200, other.statusCode());
		assertArrayEquals(bytes3, other.asByteArray());
	}

	@Test
	@DisplayName("[media-files/R3-S27] An admin does not read an answer file, an unused file or a file used only by another teacher's lesson")
	void adminDoesNotReadAnswerUnusedOrForeignlyUsedFile() {
		// given teacher A with a library file F4 that no item references
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		byte[] bytes4 = randomBytes(1000, 4);
		MediaRow f4 = createImageFile(teacherA, bytes4, "image/png");
		// and a student answer file F5 of a student of teacher A linked to an item (written directly)
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID part = createPart(teacherA, lesson, "Part", 1);
		UUID student = createStudent("anna@example.com", "student-pass-1");
		assignStudent(teacherA, student);
		byte[] bytes5 = randomBytes(1000, 5);
		AnswerFiles.Row f5 = answerFiles().create(student, teacherA, bytes5, "image/png", java.time.Instant.now(clock));
		UUID item = createItem(teacherA, part, "image", "{\"mediaId\":\"" + f5.id() + "\"}", 1);
		linkMedia(item, f5.id());
		// and a library file F6 of teacher A that is referenced only by an item of teacher B's lesson "Падежи"
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		byte[] bytes6 = randomBytes(1000, 6);
		MediaRow f6 = createImageFile(teacherA, bytes6, "image/png");
		UUID courseB = createCourse(teacherB, "Русский язык", "ru", "ru");
		itemWithFile(teacherB, courseB, "Падежи", "image", f6);
		// and a logged-in admin and a client with no session
		TestClient admin = loggedInAdmin();
		TestClient anonymous = newClient();

		// when the admin requests F4, F5, F6 and an unknown id, each also with If-None-Match of its ETag where known
		List<Response> denied = new ArrayList<>();
		denied.add(admin.get(MEDIA + f4.id()));
		denied.add(get(admin, f4, "If-None-Match", quoted(f4)));
		denied.add(admin.get(MEDIA + f5.id()));
		denied.add(admin.get(MEDIA + f5.id(), Map.of("If-None-Match", "\"" + f5.sha256() + "\"")));
		denied.add(admin.get(MEDIA + f6.id()));
		denied.add(get(admin, f6, "If-None-Match", quoted(f6)));
		denied.add(admin.get(MEDIA + UUID.randomUUID()));
		// and the client with no session requests F4
		Response noSession = anonymous.get(MEDIA + f4.id());

		// then every response to the admin is 404 NOT_FOUND without errors, ETag, bytes or content type
		for (Response response : denied) {
			assertEquals(404, response.statusCode());
			assertEquals("NOT_FOUND", response.jsonPath().getString("code"));
			assertFalse(response.jsonPath().getMap("$").containsKey("errors"));
			assertNull(response.header("ETag"));
			assertFalse(response.asString().contains("image/png"));
			for (byte[] bytes : List.of(bytes4, bytes5, bytes6)) {
				assertFalse(response.asString().contains(new String(bytes, 0, 50, StandardCharsets.ISO_8859_1)));
			}
		}
		// and all those bodies are equal apart from instance
		Map<String, Object> first = withoutInstance(denied.get(0));
		for (Response response : denied) {
			assertEquals(first, withoutInstance(response));
		}
		// and the client with no session gets 401 UNAUTHENTICATED
		assertEquals(401, noSession.statusCode());
		assertEquals("UNAUTHENTICATED", noSession.jsonPath().getString("code"));
	}

	@Test
	@DisplayName("[media-files/R3-S28] An admin reads a file of a deactivated teacher")
	void adminReadsFileOfDeactivatedTeacher() {
		// given the deactivated teacher "Ольга Петрова" with the lesson "Басни Крылова" with an image item for a PNG F7
		UUID teacher = createUser("TEACHER", "Ольга Петрова", "olga@example.com", "teacher-pass-1", false);
		byte[] bytes7 = randomBytes(2000, 7);
		MediaRow f7 = createImageFile(teacher, bytes7, "image/png");
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", "ru");
		itemWithFile(teacher, course, "Басни Крылова", "image", f7);
		// and a logged-in admin
		TestClient admin = loggedInAdmin();

		// when the admin requests F7
		Response response = admin.get(MEDIA + f7.id(), Map.of("Accept-Encoding", "gzip"));

		// then the response is 200 with the stored bytes and the headers of R3-S1
		assertEquals(200, response.statusCode());
		assertArrayEquals(bytes7, response.asByteArray());
		assertEquals("2000", response.header("Content-Length"));
		assertSafeHeaders(response, f7);
	}
}
