package com.teachdash.media.api;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.media.support.MediaApiTest;
import com.teachdash.support.MediaFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** media-files R3: the owner or an entitled student reads a file, with Range (R3-S1 to R3-S14). */
class MediaReadTest extends MediaApiTest {

	private static final String MEDIA = "/api/media/";

	private static byte[] randomBytes(int size) {
		byte[] bytes = new byte[size];
		new Random(7).nextBytes(bytes);
		return bytes;
	}

	private TestClient loggedInTeacher(String email) {
		createTeacher(email, "teacher-pass-1");
		return loggedInAs(email);
	}

	private MediaRow mp3Of(String email, byte[] content) {
		UUID teacher = jdbc.sql("select id from users where email = :email")
				.param("email", email).query(UUID.class).single();
		return createAudioFile(teacher, content, "audio/mpeg");
	}

	private static Response get(TestClient client, MediaRow file, String headerName, String headerValue) {
		return client.get(MEDIA + file.id(), Map.of(headerName, headerValue));
	}

	/** The headers every response carries, whatever its status. */
	private static void assertSafeHeaders(Response response, MediaRow file) {
		assertEquals(file.contentType(), response.header("Content-Type"));
		assertEquals("nosniff", response.header("X-Content-Type-Options"));
		assertEquals("sandbox; default-src 'none'", response.header("Content-Security-Policy"));
		assertEquals("private, no-cache", response.header("Cache-Control"));
		assertEquals("\"" + file.sha256() + "\"", response.header("ETag"));
		assertEquals("inline", response.header("Content-Disposition"));
		assertEquals("bytes", response.header("Accept-Ranges"));
		assertNull(response.header("Pragma"));
		assertNull(response.header("Expires"));
		assertNull(response.header("Content-Encoding"));
	}

	@Test
	@DisplayName("[media-files/R3-S1] The owner reads the whole file with the safe headers")
	void ownerReadsWholeFile() {
		// given a logged-in teacher A who owns a stored MP3 of 5000 bytes
		TestClient teacher = loggedInTeacher("a@example.com");
		byte[] bytes = randomBytes(5000);
		MediaRow file = mp3Of("a@example.com", bytes);

		// when teacher A requests the file with Accept-Encoding gzip
		Response response = get(teacher, file, "Accept-Encoding", "gzip");

		// then the response is 200 with the stored bytes, Content-Length 5000 and the safe headers
		assertEquals(200, response.statusCode());
		assertArrayEquals(bytes, response.asByteArray());
		assertEquals("5000", response.header("Content-Length"));
		assertSafeHeaders(response, file);
	}

	@Test
	@DisplayName("[media-files/R3-S2] A byte range and a suffix range give 206")
	void byteAndSuffixRangesGive206() {
		// given a logged-in teacher A who owns a stored MP3 of 5000 bytes
		TestClient teacher = loggedInTeacher("a@example.com");
		byte[] bytes = randomBytes(5000);
		MediaRow file = mp3Of("a@example.com", bytes);

		// when teacher A requests bytes=100-199, bytes=-500 and bytes=4999-4999
		Response first = get(teacher, file, "Range", "bytes=100-199");
		Response suffix = get(teacher, file, "Range", "bytes=-500");
		Response last = get(teacher, file, "Range", "bytes=4999-4999");

		// then the responses are 206 with the right bytes and Content-Range, and the safe headers
		assertPartial(first, file, Arrays.copyOfRange(bytes, 100, 200), "bytes 100-199/5000");
		assertPartial(suffix, file, Arrays.copyOfRange(bytes, 4500, 5000), "bytes 4500-4999/5000");
		assertPartial(last, file, Arrays.copyOfRange(bytes, 4999, 5000), "bytes 4999-4999/5000");
	}

	private static void assertPartial(Response response, MediaRow file, byte[] expected, String contentRange) {
		assertEquals(206, response.statusCode());
		assertArrayEquals(expected, response.asByteArray());
		assertEquals(contentRange, response.header("Content-Range"));
		assertSafeHeaders(response, file);
	}

	@Test
	@DisplayName("[media-files/R3-S3] An open end and an end beyond the size are clamped")
	void openEndAndLargeEndAreClamped() {
		// given a logged-in teacher A who owns a stored MP3 of 5000 bytes
		TestClient teacher = loggedInTeacher("a@example.com");
		byte[] bytes = randomBytes(5000);
		MediaRow file = mp3Of("a@example.com", bytes);

		// when teacher A requests bytes=0- and bytes=4000-9999
		Response open = get(teacher, file, "Range", "bytes=0-");
		Response beyond = get(teacher, file, "Range", "bytes=4000-9999");

		// then both are 206, clamped to the size
		assertPartial(open, file, bytes, "bytes 0-4999/5000");
		assertPartial(beyond, file, Arrays.copyOfRange(bytes, 4000, 5000), "bytes 4000-4999/5000");
	}

	@Test
	@DisplayName("[media-files/R3-S4] A range that cannot be satisfied gives 416")
	void unsatisfiableRangeGives416() {
		// given a logged-in teacher A who owns a stored MP3 of 5000 bytes
		TestClient teacher = loggedInTeacher("a@example.com");
		MediaRow file = mp3Of("a@example.com", randomBytes(5000));

		// when teacher A requests bytes=5000-5100 and bytes=9000-
		Response first = get(teacher, file, "Range", "bytes=5000-5100");
		Response second = get(teacher, file, "Range", "bytes=9000-");

		// then both are 416 with Content-Range bytes */5000, the safe headers and no file bytes
		for (Response response : List.of(first, second)) {
			assertEquals(416, response.statusCode());
			assertEquals("bytes */5000", response.header("Content-Range"));
			assertSafeHeaders(response, file);
			assertEquals(0, response.asByteArray().length);
		}
	}

	@Test
	@DisplayName("[media-files/R3-S5] A multi-range or malformed Range is ignored")
	void multiRangeOrMalformedRangeIsIgnored() {
		// given a logged-in teacher A who owns a stored MP3 of 5000 bytes
		TestClient teacher = loggedInTeacher("a@example.com");
		byte[] bytes = randomBytes(5000);
		MediaRow file = mp3Of("a@example.com", bytes);

		// when teacher A requests with four ignored Range forms
		List<Response> responses = List.of("bytes=0-9,20-29", "bytes=abc", "bytes=5-2", "items=0-9").stream()
				.map(range -> get(teacher, file, "Range", range))
				.toList();

		// then each is 200 with the full body, Content-Length 5000 and the safe headers
		for (Response response : responses) {
			assertEquals(200, response.statusCode());
			assertArrayEquals(bytes, response.asByteArray());
			assertEquals("5000", response.header("Content-Length"));
			assertSafeHeaders(response, file);
		}
	}

	@Test
	@DisplayName("[media-files/R3-S6] A matching If-None-Match gives 304")
	void matchingIfNoneMatchGives304() {
		// given a logged-in teacher A who owns a stored MP3 and the ETag of its first response
		TestClient teacher = loggedInTeacher("a@example.com");
		byte[] bytes = randomBytes(5000);
		MediaRow file = mp3Of("a@example.com", bytes);
		String etag = teacher.get(MEDIA + file.id()).header("ETag");

		// when teacher A requests with If-None-Match equal to it, and with another value
		Response matching = get(teacher, file, "If-None-Match", String.valueOf(etag));
		Response other = get(teacher, file, "If-None-Match", "\"other\"");

		// then the first is 304 with an empty body, the same ETag and Cache-Control and no Content-Type, and the second is 200 with the full body
		assertEquals(304, matching.statusCode());
		assertEquals(0, matching.asByteArray().length);
		assertEquals("\"" + file.sha256() + "\"", matching.header("ETag"));
		assertEquals("private, no-cache", matching.header("Cache-Control"));
		assertNull(matching.header("Content-Type"));
		assertEquals(200, other.statusCode());
		assertArrayEquals(bytes, other.asByteArray());
	}

	private static final String PASSWORD = "student-pass-1";

	/** A student of the teacher, assigned to the course. */
	private UUID courseStudent(UUID teacher, UUID course, String name, String email) {
		UUID student = createUser("STUDENT", name, email, PASSWORD, true);
		assignStudent(teacher, student);
		assignCourse(course, student);
		return student;
	}

	private void openLesson(UUID course, UUID student, UUID lesson) {
		jdbc.sql("insert into lesson_access (course_id, student_id, lesson_id, opened_at) values (:c, :s, :l, :t)")
				.param("c", course).param("s", student).param("l", lesson)
				.param("t", Timestamp.from(Instant.now(clock))).update();
	}

	/** A lesson with a part holding an image item for the file, written directly with its item_media row. */
	private UUID lessonWithImage(UUID teacher, UUID course, String title, int position, MediaRow file) {
		UUID lesson = createLesson(teacher, course, title, position);
		UUID part = createPart(teacher, lesson, "Part", 1);
		UUID item = createItem(teacher, part, "image", "{\"mediaId\":\"" + file.id() + "\"}", 1);
		jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
				.param("item", item).param("media", file.id()).update();
		return lesson;
	}

	private static Map<String, Object> withoutInstance(Response response) {
		Map<String, Object> body = new java.util.HashMap<>(response.jsonPath().getMap("$"));
		body.remove("instance");
		return body;
	}

	@Test
	@DisplayName("[media-files/R3-S7] Another teacher, an admin and a student get 404, a stranger gets 401")
	void nonOwnersGet404() {
		// given a file F of teacher A, a logged-in teacher B, a logged-in admin
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		byte[] bytes = randomBytes(5000);
		MediaRow file = createImageFile(teacherA, bytes, "image/png");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		TestClient teacherBClient = loggedInAs("b@example.com");
		TestClient admin = loggedInAdmin();
		// and a separate library file F0 of teacher A that no item references
		MediaRow file0 = createImageFile(teacherA, randomBytes(101), "image/png");
		// and a student of teacher A with no open lesson using F: F unreferenced
		UUID courseFree = createCourse(teacherA, "Free", "en", "en");
		UUID lessonFree = createLesson(teacherA, courseFree, "Free lesson", 1);
		UUID free = courseStudent(teacherA, courseFree, "Free", "free@example.com");
		openLesson(courseFree, free, lessonFree);
		// F referenced only by an item of a closed lesson
		UUID courseClosed = createCourse(teacherA, "Closed", "en", "en");
		lessonWithImage(teacherA, courseClosed, "Closed lesson", 1, file);
		courseStudent(teacherA, courseClosed, "Closed", "closed@example.com");
		// a student whose assignment and lesson access were removed
		UUID courseRemoved = createCourse(teacherA, "Removed", "en", "en");
		UUID lessonRemoved = lessonWithImage(teacherA, courseRemoved, "Removed lesson", 1, file);
		UUID removed = courseStudent(teacherA, courseRemoved, "Removed", "removed@example.com");
		openLesson(courseRemoved, removed, lessonRemoved);
		jdbc.sql("delete from course_assignments where student_id = :s").param("s", removed).update();
		// and a student of a deactivated teacher, whose assignments the deactivation removed
		UUID teacherD = createTeacher("d@example.com", "teacher-pass-1");
		MediaRow fileD = createImageFile(teacherD, randomBytes(100), "image/png");
		UUID courseD = createCourse(teacherD, "Deactivated", "en", "en");
		UUID lessonD = lessonWithImage(teacherD, courseD, "D lesson", 1, fileD);
		UUID ofD = courseStudent(teacherD, courseD, "OfD", "ofd@example.com");
		openLesson(courseD, ofD, lessonD);
		assertEquals(200, loggedInAs("ofd@example.com").get(MEDIA + fileD.id()).statusCode());
		admin.post("/api/admin/teachers/" + teacherD + "/deactivate").then().statusCode(204);
		// and a student of teacher B
		UUID courseB = createCourse(teacherB, "B course", "en", "en");
		UUID ofB = courseStudent(teacherB, courseB, "OfB", "ofb@example.com");
		// and a file G of teacher B that an item of a lesson open to the student of teacher A references, written directly
		MediaRow fileG = createImageFile(teacherB, randomBytes(100), "image/png");
		UUID lessonG = lessonWithImage(teacherA, courseFree, "G lesson", 2, fileG);
		openLesson(courseFree, free, lessonG);
		// and a client with no session
		TestClient anonymous = newClient();
		String etag = "\"" + file.sha256() + "\"";

		// when each of them requests F (or G, or the file of the deactivated teacher), as its own request, also with If-None-Match
		Map<String, Response> denied = new java.util.LinkedHashMap<>();
		Map<String, TestClient> clients = new java.util.LinkedHashMap<>();
		clients.put("teacher B", teacherBClient);
		clients.put("unreferenced", loggedInAs("free@example.com"));
		clients.put("closed lesson", loggedInAs("closed@example.com"));
		clients.put("removed", loggedInAs("removed@example.com"));
		clients.put("student of B", loggedInAs("ofb@example.com"));
		for (Map.Entry<String, TestClient> entry : clients.entrySet()) {
			denied.put(entry.getKey(), entry.getValue().get(MEDIA + file.id()));
			denied.put(entry.getKey() + " with If-None-Match", get(entry.getValue(), file, "If-None-Match", etag));
		}
		denied.put("admin (F0)", admin.get(MEDIA + file0.id()));
		denied.put("admin (F0) with If-None-Match", get(admin, file0, "If-None-Match", "\"" + file0.sha256() + "\""));
		TestClient free2 = clients.get("unreferenced");
		denied.put("file G of teacher B", free2.get(MEDIA + fileG.id()));
		denied.put("file G with If-None-Match", get(free2, fileG, "If-None-Match", "\"" + fileG.sha256() + "\""));
		TestClient ofDClient = loggedInAs("ofd@example.com");
		denied.put("deactivated teacher", ofDClient.get(MEDIA + fileD.id()));
		denied.put("deactivated teacher with If-None-Match",
				get(ofDClient, fileD, "If-None-Match", "\"" + fileD.sha256() + "\""));
		Response noSession = anonymous.get(MEDIA + file.id());

		// then every response from the logged-in clients is 404 NOT_FOUND without errors, ETag, bytes or content type
		for (Map.Entry<String, Response> entry : denied.entrySet()) {
			Response response = entry.getValue();
			String name = entry.getKey();
			assertEquals(404, response.statusCode(), name);
			assertEquals("NOT_FOUND", response.jsonPath().getString("code"), name);
			assertFalse(response.jsonPath().getMap("$").containsKey("errors"), name);
			assertNull(response.header("ETag"), name);
			assertFalse(response.asString().contains("image/png"), name);
			assertFalse(response.asString()
					.contains(new String(bytes, 0, 50, java.nio.charset.StandardCharsets.ISO_8859_1)), name);
		}
		// and all those bodies are equal apart from instance
		Map<String, Object> first = withoutInstance(denied.values().iterator().next());
		for (Map.Entry<String, Response> entry : denied.entrySet()) {
			assertEquals(first, withoutInstance(entry.getValue()), entry.getKey());
		}
		// and the client with no session gets 401 UNAUTHENTICATED
		assertEquals(401, noSession.statusCode());
		assertEquals("UNAUTHENTICATED", noSession.jsonPath().getString("code"));
	}

	@Test
	@DisplayName("[media-files/R3-S8] An unknown or malformed id is 404")
	void unknownOrMalformedIdIs404() {
		// given a logged-in teacher A who owns a file, and the id of a file whose row was deleted
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		createAudioFile(teacherA, randomBytes(100), "audio/mpeg");
		MediaRow deleted = createAudioFile(teacherA, randomBytes(100), "audio/mpeg");
		jdbc.sql("delete from media_files where id = :id").param("id", deleted.id()).update();

		// when teacher A requests a random unknown uuid, "not-a-uuid" and the id of the deleted row
		List<Response> responses = List.of(
				teacher.get(MEDIA + UUID.randomUUID()),
				teacher.get(MEDIA + "not-a-uuid"),
				teacher.get(MEDIA + deleted.id()));

		// then each is 404 NOT_FOUND without errors
		for (Response response : responses) {
			assertEquals(404, response.statusCode());
			assertEquals("NOT_FOUND", response.jsonPath().getString("code"));
			assertFalse(response.jsonPath().getMap("$").containsKey("errors"));
		}
	}

	@Test
	@DisplayName("[media-files/R3-S9] The stored type is served, not the client's header")
	void storedTypeIsServed() {
		// given a logged-in teacher A who uploaded a PNG sent as text/html named page.html, and a valid M4A
		TestClient teacher = loggedInTeacher("a@example.com");
		Response pngUpload = teacher.postMultipart("/api/teacher/media", "file", "page.html", "text/html",
				MediaFixtures.png());
		Response m4aUpload = teacher.postMultipart("/api/teacher/media", "file", "a.m4a", "audio/mp4",
				MediaFixtures.m4a());
		assertEquals(201, pngUpload.statusCode());
		assertEquals(201, m4aUpload.statusCode());

		// when teacher A requests both files
		Response pngResponse = teacher.get(MEDIA + pngUpload.jsonPath().getString("id"));
		Response m4aResponse = teacher.get(MEDIA + m4aUpload.jsonPath().getString("id"));

		// then they have Content-Type image/png and audio/mp4, nosniff, and no file name in any header
		assertEquals(200, pngResponse.statusCode());
		assertEquals("image/png", pngResponse.header("Content-Type"));
		assertEquals(200, m4aResponse.statusCode());
		assertEquals("audio/mp4", m4aResponse.header("Content-Type"));
		for (Response response : List.of(pngResponse, m4aResponse)) {
			assertEquals("nosniff", response.header("X-Content-Type-Options"));
			assertTrue(response.headers().asList().stream().noneMatch(h -> h.getValue().contains("page.html")));
			assertEquals("inline", response.header("Content-Disposition"));
		}
	}

	@Test
	@DisplayName("[media-files/R3-S10] If-Range applies the Range only for the current ETag")
	void ifRangeAppliesRangeOnlyForCurrentEtag() {
		// given a logged-in teacher A who owns a stored MP3 of 5000 bytes and the ETag of its first response
		TestClient teacher = loggedInTeacher("a@example.com");
		byte[] bytes = randomBytes(5000);
		MediaRow file = mp3Of("a@example.com", bytes);
		String etag = String.valueOf(teacher.get(MEDIA + file.id()).header("ETag"));

		// when teacher A requests bytes=0-99 with If-Range equal to the ETag, and with another If-Range value
		Response current = teacher.get(MEDIA + file.id(), Map.of("Range", "bytes=0-99", "If-Range", etag));
		Response stale = teacher.get(MEDIA + file.id(), Map.of("Range", "bytes=0-99", "If-Range", "\"other\""));

		// then the first is 206 with the first 100 bytes, and the second is 200 with the full body
		assertEquals(206, current.statusCode());
		assertArrayEquals(Arrays.copyOfRange(bytes, 0, 100), current.asByteArray());
		assertEquals("bytes 0-99/5000", current.header("Content-Range"));
		assertEquals(200, stale.statusCode());
		assertArrayEquals(bytes, stale.asByteArray());
	}

	@Test
	@DisplayName("[media-files/R3-S11] If-Match is checked before If-None-Match and Range")
	void ifMatchIsCheckedFirst() {
		// given a logged-in teacher A who owns a stored MP3 of 5000 bytes and the quoted ETag of its first response
		TestClient teacher = loggedInTeacher("a@example.com");
		byte[] bytes = randomBytes(5000);
		MediaRow file = mp3Of("a@example.com", bytes);
		String etag = get(teacher, file, "Accept-Encoding", "gzip").header("ETag");

		// when teacher A requests the file with each of the six If-Match forms
		Response other = get(teacher, file, "If-Match", "\"other\"");
		Response weak = get(teacher, file, "If-Match", "W/" + etag);
		Response star = get(teacher, file, "If-Match", "*");
		Response matching = get(teacher, file, "If-Match", etag);
		Response withIfNoneMatch = teacher.get(MEDIA + file.id(),
				Map.of("If-Match", "\"other\"", "If-None-Match", etag));
		Response withRange = teacher.get(MEDIA + file.id(), Map.of("If-Match", "\"other\"", "Range", "bytes=0-99"));

		// then the non-matching and weak ones are 412 with an empty body and no Content-Range,
		// the star and the matching ones are 200 with the full body and the safe headers, and the last two are 412
		for (Response response : List.of(other, weak, withIfNoneMatch, withRange)) {
			assertEquals(412, response.statusCode());
			assertEquals(0, response.asByteArray().length);
			assertNull(response.header("Content-Range"));
		}
		for (Response response : List.of(star, matching)) {
			assertEquals(200, response.statusCode());
			assertArrayEquals(bytes, response.asByteArray());
			assertSafeHeaders(response, file);
		}
	}

	@Test
	@DisplayName("[media-files/R3-S12] A row whose bytes are missing from the storage is a 404")
	void missingBytesIs404() {
		// given a logged-in teacher A who owns a row whose bytes are missing from the storage
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		MediaRow file = createAudioFile(teacherA, randomBytes(100), "audio/mpeg");
		try {
			java.nio.file.Files.delete(storageRoot().resolve(file.storageKey()));
		}
		catch (java.io.IOException e) {
			throw new java.io.UncheckedIOException(e);
		}

		// when teacher A requests it, and requests an unknown id
		Response missing = teacher.get(MEDIA + file.id());
		Response unknown = teacher.get(MEDIA + UUID.randomUUID());

		// then the first is 404 NOT_FOUND without errors, ETag or metadata, with the same body as the unknown id, apart from the request path in `instance`
		assertEquals(404, missing.statusCode());
		assertEquals("NOT_FOUND", missing.jsonPath().getString("code"));
		assertFalse(missing.jsonPath().getMap("$").containsKey("errors"));
		assertNull(missing.header("ETag"));
		assertFalse(missing.asString().contains("audio/mpeg"));
		Map<String, Object> missingBody = new java.util.HashMap<>(missing.jsonPath().getMap("$"));
		Map<String, Object> unknownBody = new java.util.HashMap<>(unknown.jsonPath().getMap("$"));
		missingBody.remove("instance");
		unknownBody.remove("instance");
		assertEquals(unknownBody, missingBody);
	}

	@Test
	@DisplayName("[media-files/R3-S13] A student of an open lesson that uses the file reads it")
	void aStudentOfAnOpenLessonReadsTheFile() {
		// given an image F1 of 3000 bytes of teacher A, an image item for F1 in a lesson open for the logged-in student Anna
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		byte[] bytes = randomBytes(3000);
		MediaRow file = createImageFile(teacherA, bytes, "image/png");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = lessonWithImage(teacherA, course, "Pictures", 1, file);
		UUID anna = courseStudent(teacherA, course, "Anna", "anna@example.com");
		openLesson(course, anna, lesson);
		TestClient student = loggedInAs("anna@example.com");
		String etag = "\"" + file.sha256() + "\"";

		// when Anna requests the file with Accept-Encoding gzip, with a Range, with If-None-Match of its ETag, and with a non-matching If-Match
		Response whole = get(student, file, "Accept-Encoding", "gzip");
		Response range = get(student, file, "Range", "bytes=100-199");
		Response notModified = get(student, file, "If-None-Match", etag);
		Response preconditionFailed = get(student, file, "If-Match", "\"other\"");

		// then the first is 200 with the stored bytes and the headers of R3-S1
		assertEquals(200, whole.statusCode());
		assertArrayEquals(bytes, whole.asByteArray());
		assertEquals("3000", whole.header("Content-Length"));
		assertSafeHeaders(whole, file);
		// and the second is 206 with the bytes 100 to 199 and Content-Range
		assertPartial(range, file, Arrays.copyOfRange(bytes, 100, 200), "bytes 100-199/3000");
		// and the third is 304 with an empty body and the same ETag
		assertEquals(304, notModified.statusCode());
		assertEquals(0, notModified.asByteArray().length);
		assertEquals(etag, notModified.header("ETag"));
		// and the fourth is 412 with an empty body
		assertEquals(412, preconditionFailed.statusCode());
		assertEquals(0, preconditionFailed.asByteArray().length);
	}

	@Test
	@DisplayName("[media-files/R3-S14] The student loses access when the lesson is closed or the item no longer uses the file")
	void theStudentLosesAccess() {
		// given an image F1 of teacher A used by an image item in a lesson open for the logged-in student Anna
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		MediaRow f1 = createImageFile(teacherA, randomBytes(3000), "image/png");
		byte[] f2Bytes = randomBytes(3000);
		MediaRow f2 = createImageFile(teacherA, f2Bytes, "image/png");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Pictures", 1);
		UUID part = createPart(teacherA, lesson, "Part", 1);
		UUID item = createItem(teacherA, part, "image", "{\"mediaId\":\"" + f1.id() + "\"}", 1);
		jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
				.param("item", item).param("media", f1.id()).update();
		UUID anna = courseStudent(teacherA, course, "Anna", "anna@example.com");
		UUID boris = courseStudent(teacherA, course, "Boris", "boris@example.com");
		openLesson(course, anna, lesson);
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");
		String etag = "\"" + f1.sha256() + "\"";
		String access = "/api/teacher/courses/" + course + "/students/" + anna + "/lessons/" + lesson + "/access";

		// when Anna requests the file, then after teacher A closes the lesson for her, after the reopen and after the edit to F2, with If-None-Match
		Response first = annaClient.get(MEDIA + f1.id());
		Response secondBefore = annaClient.get(MEDIA + f2.id());
		List<Response> boris404 = new java.util.ArrayList<>();
		boris404.add(borisClient.get(MEDIA + f1.id()));
		teacher.delete(access).then().statusCode(204);
		Response closed = get(annaClient, f1, "If-None-Match", etag);
		boris404.add(get(borisClient, f1, "If-None-Match", etag));
		teacher.put(access).then().statusCode(204);
		Response reopened = get(annaClient, f1, "If-None-Match", etag);
		boris404.add(get(borisClient, f1, "If-None-Match", etag));
		Map<String, Object> edit = new java.util.HashMap<>();
		edit.put("version", 1);
		edit.put("payload", Map.of("mediaId", f2.id().toString()));
		teacher.patch("/api/teacher/courses/" + course + "/lessons/" + lesson + "/parts/" + part + "/items/" + item,
				edit)
				.then().statusCode(200);
		Response edited = get(annaClient, f1, "If-None-Match", etag);
		Response secondAfter = annaClient.get(MEDIA + f2.id());
		boris404.add(get(borisClient, f1, "If-None-Match", etag));

		// then Anna's first request was 200 with the ETag
		assertEquals(200, first.statusCode());
		assertEquals(etag, first.header("ETag"));
		// and after the close her response is 404 NOT_FOUND with no ETag, not 304
		assertEquals(404, closed.statusCode());
		assertEquals("NOT_FOUND", closed.jsonPath().getString("code"));
		assertNull(closed.header("ETag"));
		// and after the reopen it is 304
		assertEquals(304, reopened.statusCode());
		// and after the edit it is 404 again, and F2 is not readable by Anna until a lesson open for her uses it
		assertEquals(404, edited.statusCode());
		assertNull(edited.header("ETag"));
		assertEquals(404, secondBefore.statusCode());
		assertEquals(200, secondAfter.statusCode());
		assertArrayEquals(f2Bytes, secondAfter.asByteArray());
		// and every response to Boris is 404
		for (Response response : boris404) {
			assertEquals(404, response.statusCode());
			assertEquals("NOT_FOUND", response.jsonPath().getString("code"));
		}
	}
}
