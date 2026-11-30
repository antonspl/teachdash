package com.teachdash.media.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.media.support.MediaApiTest;
import com.teachdash.media.support.MediaFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** media-files R1: upload, type detection, access rules (R1-S1 to R1-S8). */
class MediaUploadTest extends MediaApiTest {

	private static final String UPLOAD = "/api/teacher/media";

	private TestClient loggedInTeacher(String email) {
		createTeacher(email, "teacher-pass-1");
		return loggedInAs(email);
	}

	private static Response upload(TestClient client, String fileName, String partType, byte[] content) {
		return client.postMultipart(UPLOAD, "file", fileName, partType, content);
	}

	private static Set<String> propertyNames(Response response) {
		Map<String, Object> body = response.jsonPath().getMap("$");
		return body.keySet();
	}

	private void assertNothingStored() {
		assertEquals(0, countRows("media_files"));
		assertEquals(List.of(), storedKeys());
		assertEquals(List.of(), tempFiles());
	}

	private static void assertUnsupported(Response response) {
		assertEquals(415, response.statusCode());
		assertEquals("UNSUPPORTED_FILE_TYPE", response.jsonPath().getString("code"));
		assertFalse(response.jsonPath().getMap("$").containsKey("errors"));
	}

	@Test
	@DisplayName("[media-files/R1-S1] A teacher uploads a JPEG and gets its id")
	void teacherUploadsJpeg() {
		// given a logged-in teacher A and a valid JPEG of 800 bytes
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		byte[] jpeg = MediaFixtures.padded(MediaFixtures.jpeg(), 800);

		// when teacher A uploads it as the part file
		Response response = upload(teacher, "photo.jpg", "image/jpeg", jpeg);

		// then the response is 201 with exactly id, kind, contentType and sizeBytes, and row and bytes match
		assertEquals(201, response.statusCode());
		assertEquals(Set.of("id", "kind", "contentType", "sizeBytes"), propertyNames(response));
		assertEquals("image", response.jsonPath().getString("kind"));
		assertEquals("image/jpeg", response.jsonPath().getString("contentType"));
		assertEquals(800, response.jsonPath().getInt("sizeBytes"));
		List<MediaRow> rows = mediaRows();
		assertEquals(1, rows.size());
		MediaRow row = rows.get(0);
		assertEquals(response.jsonPath().getString("id"), row.id().toString());
		assertEquals(teacherA, row.teacherId());
		assertEquals("image", row.kind());
		assertEquals("image/jpeg", row.contentType());
		assertEquals(800, row.sizeBytes());
		assertEquals(sha256Hex(jpeg), row.sha256());
		assertEquals(List.of(row.storageKey()), storedKeys());
		assertTrue(java.util.Arrays.equals(jpeg, storedBytes(row.storageKey())));
	}

	@Test
	@DisplayName("[media-files/R1-S2] Each allowed type is accepted with its kind")
	void eachAllowedTypeIsAccepted() {
		// given a logged-in teacher A and small valid files of every allowed type
		TestClient teacher = loggedInTeacher("a@example.com");

		// when teacher A uploads each of them
		Response png = upload(teacher, "a.png", "image/png", MediaFixtures.png());
		Response webp = upload(teacher, "a.webp", "image/webp", MediaFixtures.webp());
		Response gif = upload(teacher, "a.gif", "image/gif", MediaFixtures.gif());
		Response mp3Id3 = upload(teacher, "a.mp3", "audio/mpeg", MediaFixtures.mp3WithId3());
		Response mp3Sync = upload(teacher, "b.mp3", "audio/mpeg", MediaFixtures.mp3FrameSyncOnly());
		Response m4a = upload(teacher, "a.m4a", "audio/mp4", MediaFixtures.m4a());
		Response m4b = upload(teacher, "b.m4b", "audio/mp4", MediaFixtures.m4b());

		// then each response is 201 with the kind and content type of its type
		assertKind(png, "image", "image/png");
		assertKind(webp, "image", "image/webp");
		assertKind(gif, "image", "image/gif");
		assertKind(mp3Id3, "audio", "audio/mpeg");
		assertKind(mp3Sync, "audio", "audio/mpeg");
		assertKind(m4a, "audio", "audio/mp4");
		assertKind(m4b, "audio", "audio/mp4");
	}

	private static void assertKind(Response response, String kind, String contentType) {
		assertEquals(201, response.statusCode());
		assertEquals(kind, response.jsonPath().getString("kind"));
		assertEquals(contentType, response.jsonPath().getString("contentType"));
	}

	@Test
	@DisplayName("[media-files/R1-S3] The type comes from the bytes, not from the name or the header")
	void typeComesFromBytes() {
		// given a logged-in teacher A, a valid PNG, and an HTML page
		TestClient teacher = loggedInTeacher("a@example.com");

		// when teacher A uploads the PNG named song.mp3 as audio/mpeg, and the HTML named photo.png as image/png
		Response png = upload(teacher, "song.mp3", "audio/mpeg", MediaFixtures.png());
		Response html = upload(teacher, "photo.png", "image/png", MediaFixtures.html());

		// then the PNG is accepted as an image, the HTML is 415 without errors, and only the PNG is stored
		assertKind(png, "image", "image/png");
		assertUnsupported(html);
		assertEquals("image/png", mediaRows().get(0).contentType());
		assertEquals(1, countRows("media_files"));
		assertEquals(1, storedKeys().size());
	}

	@Test
	@DisplayName("[media-files/R1-S4] Other types and near misses are rejected and nothing is stored")
	void otherTypesAreRejected() {
		// given a logged-in teacher A and non-empty files that are not allowed, each declared as image/png
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		Map<String, byte[]> files = new LinkedHashMap<>();
		files.put("a.svg", MediaFixtures.svg());
		files.put("a.pdf", MediaFixtures.pdf());
		files.put("a.mov", MediaFixtures.qtVideo());
		files.put("phone.mp4", MediaFixtures.isomWithM4aCompatible());
		files.put("phone.m4a", MediaFixtures.mp42WithM4aCompatible());
		files.put("cut.m4a", MediaFixtures.truncatedFtyp());
		files.put("photo.jpg", "just some text".getBytes(StandardCharsets.UTF_8));
		files.put("short.png", new byte[] { (byte) 0x89, 0x50, 0x4E });
		files.put("a.aac", MediaFixtures.aacAdts());
		files.put("ff.bin", MediaFixtures.ffff());
		files.put("a.wav", MediaFixtures.wave());
		files.put("a.gif", MediaFixtures.gif88a());

		// when teacher A uploads each of them
		List<Response> responses = files.entrySet().stream()
				.map(file -> upload(teacher, file.getKey(), "image/png", file.getValue()))
				.toList();

		// then each is 415 without errors, and nothing is stored and usedBytes is 0
		responses.forEach(MediaUploadTest::assertUnsupported);
		assertNothingStored();
		assertEquals(0, usedBytes(teacherA));
	}

	@Test
	@DisplayName("[media-files/R1-S13] A multipart request without a boundary is a bad request and nothing is stored")
	void multipartWithoutBoundaryIsBadRequest() {
		// given a logged-in teacher A
		TestClient teacher = loggedInTeacher("a@example.com");

		// when teacher A sends a multipart upload with no boundary in the Content-Type
		Response response = teacher.postMultipartWithoutBoundary(UPLOAD);

		// then the response is 400 MALFORMED_REQUEST without errors, and nothing is stored
		assertEquals(400, response.statusCode());
		assertEquals("MALFORMED_REQUEST", response.jsonPath().getString("code"));
		assertFalse(response.jsonPath().getMap("$").containsKey("errors"));
		assertNothingStored();
	}

	@Test
	@DisplayName("[media-files/R1-S5] A missing or empty file part is a validation error")
	void missingOrEmptyFileIsValidationError() {
		// given a logged-in teacher A
		TestClient teacher = loggedInTeacher("a@example.com");

		// when teacher A sends an upload with no file part, and one with an empty file part
		Response missing = teacher.postMultipartWithoutFile(UPLOAD);
		Response empty = upload(teacher, "empty.png", "image/png", new byte[0]);

		// then both are 400 VALIDATION_FAILED with errors exactly file REQUIRED, and nothing is stored
		for (Response response : List.of(missing, empty)) {
			assertEquals(400, response.statusCode());
			assertEquals("VALIDATION_FAILED", response.jsonPath().getString("code"));
			assertEquals(List.of(Map.of("field", "file", "code", "REQUIRED")),
					response.jsonPath().getList("errors"));
		}
		assertNothingStored();
	}

	@Test
	@DisplayName("[media-files/R1-S6] The key and the row hold no upload name, teacher id or item data")
	void keyAndRowHoldNoUploadName() {
		// given a logged-in teacher A and a valid GIF
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A uploads it with a Cyrillic file name
		Response response = upload(teacher, "Секретный план урока.gif", "image/gif", MediaFixtures.gif());

		// then the response has exactly four properties and no name, and the key and row hold no name or ids
		assertEquals(201, response.statusCode());
		assertEquals(Set.of("id", "kind", "contentType", "sizeBytes"), propertyNames(response));
		assertFalse(response.asString().contains("Секретный"));
		MediaRow row = mediaRows().get(0);
		String key = row.storageKey();
		assertTrue(key.matches("^[0-9a-f]{2}/[0-9a-f]{2}/[0-9a-f-]{36}$"), key);
		String uuid = key.substring(6);
		assertEquals(uuid.replace("-", "").substring(0, 4), key.substring(0, 2) + key.substring(3, 5));
		assertFalse(key.contains(teacherA.toString()));
		assertFalse(key.contains(response.jsonPath().getString("id")));
		String rowText = jdbc.sql("select t::text from media_files t").query(String.class).single();
		assertFalse(rowText.contains("Секретный"));
		assertFalse(rowText.contains("плана"));
	}

	@Test
	@DisplayName("[media-files/R1-S7] Only a teacher with the CSRF header can upload")
	void onlyTeacherWithCsrfCanUpload() {
		// given a valid PNG, a logged-in admin, student and teacher A, and a client with no session
		byte[] png = MediaFixtures.png();
		TestClient admin = loggedInAdmin();
		createStudent("s@example.com", "student-pass-1");
		TestClient student = loggedInAs("s@example.com");
		TestClient teacher = loggedInTeacher("a@example.com").withoutCsrfHeader();
		TestClient anonymous = newClient();

		// when each uploads it, the teacher without the CSRF header
		Response noSession = upload(anonymous, "a.png", "image/png", png);
		Response asAdmin = upload(admin, "a.png", "image/png", png);
		Response asStudent = upload(student, "a.png", "image/png", png);
		Response noCsrf = upload(teacher, "a.png", "image/png", png);

		// then the responses are 401, 403, 403 and 403, and nothing is stored
		assertEquals(401, noSession.statusCode());
		assertEquals("UNAUTHENTICATED", noSession.jsonPath().getString("code"));
		assertEquals(403, asAdmin.statusCode());
		assertEquals("FORBIDDEN", asAdmin.jsonPath().getString("code"));
		assertEquals(403, asStudent.statusCode());
		assertEquals("FORBIDDEN", asStudent.jsonPath().getString("code"));
		assertEquals(403, noCsrf.statusCode());
		assertEquals("CSRF_INVALID", noCsrf.jsonPath().getString("code"));
		assertNothingStored();
	}

	@Test
	@DisplayName("[media-files/R1-S8] A deactivated teacher can neither upload, read limits nor read a file")
	void deactivatedTeacherIsRejected() {
		// given teacher A with a stored file, logged in and then deactivated, and a valid PNG
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		MediaRow stored = createImageFile(teacherA, MediaFixtures.png(), "image/png");
		jdbc.sql("update users set active = false where id = :id").param("id", teacherA).update();
		List<String> keysBefore = storedKeys();

		// when teacher A uploads the PNG, requests the limits and reads the stored file
		Response upload = upload(teacher, "a.png", "image/png", MediaFixtures.png());
		Response limits = teacher.get("/api/teacher/media/limits");
		Response read = teacher.get("/api/media/" + stored.id());

		// then all three are 401 UNAUTHENTICATED, and nothing new is stored
		for (Response response : List.of(upload, limits, read)) {
			assertEquals(401, response.statusCode());
			assertEquals("UNAUTHENTICATED", response.jsonPath().getString("code"));
		}
		assertEquals(1, countRows("media_files"));
		assertEquals(keysBefore, storedKeys());
	}
}
