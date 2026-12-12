package com.teachdash.media.api;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.session.Session;
import org.springframework.session.jdbc.JdbcIndexedSessionRepository;

import io.restassured.response.Response;

import com.teachdash.common.TokenGenerator;
import com.teachdash.media.support.AnswerFiles;
import com.teachdash.media.support.MediaApiTest;
import com.teachdash.sharelinks.domain.ShareGrants;
import com.teachdash.sharelinks.support.ShareFixtures;
import com.teachdash.support.TestClient;

/** media-files R3, the read of a shared course or lesson after a preview (R3-S20 to R3-S25). */
class SharedMediaReadTest extends MediaApiTest {

	private static final String MEDIA = "/api/media/";

	private static final String PREVIEW = "/api/teacher/share/preview";

	@Autowired
	private JdbcIndexedSessionRepository sessions;

	private ShareFixtures shares;

	@BeforeEach
	void shareFixtures() {
		shares = new ShareFixtures(jdbc, clock, sessions);
	}

	private static byte[] randomBytes(int size, long seed) {
		byte[] bytes = new byte[size];
		new Random(seed).nextBytes(bytes);
		return bytes;
	}

	private TestClient teacherClient(String email) {
		createTeacher(email, "teacher-pass-1");
		return loggedInAs(email);
	}

	private UUID idOf(String email) {
		return jdbc.sql("select id from users where email = :email").param("email", email).query(UUID.class).single();
	}

	private static Response get(TestClient client, MediaRow file, String headerName, String headerValue) {
		return client.get(MEDIA + file.id(), Map.of(headerName, headerValue));
	}

	private static String etagOf(MediaRow file) {
		return "\"" + file.sha256() + "\"";
	}

	private record Placed(
			UUID lesson,
			UUID part,
			UUID item) {
	}

	/** An item for the file in a new part of the lesson, written directly with its item_media row. */
	private Placed place(UUID teacher, UUID lesson, MediaRow file) {
		UUID part = createPart(teacher, lesson, "Part", 1 + (int) countRows("parts"));
		UUID item = createItem(teacher, part, file.kind(), "{\"mediaId\":\"" + file.id() + "\"}", 1);
		jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
				.param("item", item).param("media", file.id()).update();
		return new Placed(lesson, part, item);
	}

	private static String tokenOf(Response created) {
		String link = created.jsonPath().getString("link");
		return link.substring(link.indexOf("#token=") + "#token=".length());
	}

	private static void assertNotFound(Response response, String name) {
		assertEquals(404, response.statusCode(), name);
		assertEquals("NOT_FOUND", response.jsonPath().getString("code"), name);
		assertFalse(response.jsonPath().getMap("$").containsKey("errors"), name);
		assertNull(response.header("ETag"), name);
	}

	private static Map<String, Object> withoutInstance(Response response) {
		Map<String, Object> body = new HashMap<>(response.jsonPath().getMap("$"));
		body.remove("instance");
		return body;
	}

	/** Every response is a 404 NOT_FOUND equal apart from instance to the 404 of an unknown id, naming no file bytes. */
	private void assertUniformNotFound(TestClient reader, Map<String, Response> denied, String... contentTypes) {
		Response unknown = reader.get(MEDIA + UUID.randomUUID());
		assertNotFound(unknown, "unknown id");
		for (Map.Entry<String, Response> entry : denied.entrySet()) {
			Response response = entry.getValue();
			assertNotFound(response, entry.getKey());
			assertEquals(withoutInstance(unknown), withoutInstance(response), entry.getKey());
			for (String contentType : contentTypes) {
				assertFalse(response.asString().contains(contentType), entry.getKey());
			}
		}
	}

	@Test
	@DisplayName("[media-files/R3-S20] Another teacher reads the image and the audio of a shared course or lesson after a preview")
	void anotherTeacherReadsSharedCourseAndLessonFiles() {
		// given teacher A with the course "English B1", the lesson "Greetings" with an image F1 and an MP3 F2, and a course link
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		byte[] imageBytes = randomBytes(3000, 1);
		byte[] audioBytes = randomBytes(5000, 2);
		MediaRow f1 = createImageFile(teacherA, imageBytes, "image/png");
		MediaRow f2 = createAudioFile(teacherA, audioBytes, "audio/mpeg");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		place(teacherA, greetings, f1);
		place(teacherA, greetings, f2);
		String courseToken = shares.courseLink(teacherA, english);
		// and the lesson "Басни Крылова" in the course "Литература 9 класс" with an image F3, and a lesson link
		MediaRow f3 = createImageFile(teacherA, randomBytes(2000, 3), "image/png");
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		place(teacherA, fables, f3);
		String lessonToken = shares.lessonLink(teacherA, fables);
		// and teacher B who previewed both links
		TestClient teacherB = teacherClient("b@example.com");
		shares.grant(teacherB, courseToken, lessonToken);

		// when teacher B requests F1 with gzip and with If-None-Match, F2 with a Range, and F3
		Response whole = get(teacherB, f1, "Accept-Encoding", "gzip");
		Response notModified = get(teacherB, f1, "If-None-Match", etagOf(f1));
		Response range = get(teacherB, f2, "Range", "bytes=100-199");
		Response lessonFile = teacherB.get(MEDIA + f3.id());

		// then F1 is 200 with the stored bytes and the safe headers
		assertEquals(200, whole.statusCode());
		assertArrayEquals(imageBytes, whole.asByteArray());
		assertEquals("image/png", whole.header("Content-Type"));
		assertEquals("nosniff", whole.header("X-Content-Type-Options"));
		assertEquals("sandbox; default-src 'none'", whole.header("Content-Security-Policy"));
		assertEquals("private, no-cache", whole.header("Cache-Control"));
		assertEquals(etagOf(f1), whole.header("ETag"));
		assertNull(whole.header("Content-Encoding"));
		// and the second is 304 with an empty body
		assertEquals(304, notModified.statusCode());
		assertEquals(0, notModified.asByteArray().length);
		// and F2 is 206 with the bytes 100 to 199
		assertEquals(206, range.statusCode());
		assertArrayEquals(java.util.Arrays.copyOfRange(audioBytes, 100, 200), range.asByteArray());
		assertEquals("bytes 100-199/5000", range.header("Content-Range"));
		// and F3 is 200
		assertEquals(200, lessonFile.statusCode());
	}

	@Test
	@DisplayName("[media-files/R3-S21] A file outside the shared target, an answer file and an unreferenced file are not found")
	void filesOutsideTheSharedTargetAreNotFound() {
		// given teacher A with a course link for "English B1" with the lesson "Greetings" using F1
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		MediaRow f1 = createImageFile(teacherA, randomBytes(3000, 1), "image/png");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		Placed inGreetings = place(teacherA, greetings, f1);
		String courseToken = shares.courseLink(teacherA, english);
		// and a lesson link for "Басни Крылова" in the course "Литература 9 класс", which also has the lesson "Загадки" using F4
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		UUID riddles = createLesson(teacherA, literature, "Загадки", 2);
		MediaRow f4 = createImageFile(teacherA, randomBytes(1000, 4), "image/png");
		place(teacherA, riddles, f4);
		String lessonToken = shares.lessonLink(teacherA, fables);
		// and F5 used only by a lesson of the course "Maths" without a link, and an unreferenced F6
		MediaRow f5 = createImageFile(teacherA, randomBytes(1000, 5), "image/png");
		UUID maths = createCourse(teacherA, "Maths", "en", "en");
		place(teacherA, createLesson(teacherA, maths, "Fractions", 1), f5);
		MediaRow f6 = createImageFile(teacherA, randomBytes(1000, 6), "image/png");
		// and an answer file F7 of a student of teacher A linked by an item_media row to an image item of "Greetings"
		UUID anna = createUser("STUDENT", "Анна", "anna@example.com", "student-pass-1", true);
		assignStudent(teacherA, anna);
		AnswerFiles.Row f7 = answerFiles().createImage(anna, teacherA, randomBytes(1000, 7), "image/png");
		jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
				.param("item", inGreetings.item()).param("media", f7.id()).update();
		// and a file F8 of a third teacher C linked by an item_media row (written directly, item-image refuses it) to another image item of "Greetings"
		UUID teacherC = createTeacher("c@example.com", "teacher-pass-1");
		MediaRow f8 = createImageFile(teacherC, randomBytes(1000, 8), "image/png");
		UUID secondPart = createPart(teacherA, greetings, "Second", 2);
		UUID secondItem = createItem(teacherA, secondPart, "image", "{\"mediaId\":\"" + f8.id() + "\"}", 1);
		jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
				.param("item", secondItem).param("media", f8.id()).update();
		// and teacher B who previewed the two links
		createTeacher("b@example.com", "teacher-pass-1");
		TestClient reader = loggedInAs("b@example.com");
		shares.grant(reader, courseToken, lessonToken);

		// when teacher B requests F4, F5, F6, F7, F8, each also with If-None-Match of its ETag
		Map<String, Response> denied = new LinkedHashMap<>();
		Map<String, String> etags = Map.of(
				"F4", etagOf(f4), "F5", etagOf(f5), "F6", etagOf(f6), "F7", "\"" + f7.sha256() + "\"", "F8",
				etagOf(f8));
		Map<String, UUID> ids = Map.of("F4", f4.id(), "F5", f5.id(), "F6", f6.id(), "F7", f7.id(), "F8", f8.id());
		for (String name : List.of("F4", "F5", "F6", "F7", "F8")) {
			denied.put(name, reader.get(MEDIA + ids.get(name)));
			denied.put(name + " with If-None-Match",
					reader.get(MEDIA + ids.get(name), Map.of("If-None-Match", etags.get(name))));
		}

		// then every response is the uniform 404 and F1 is still 200
		assertUniformNotFound(reader, denied, f4.contentType(), f5.contentType(), f6.contentType(), f7.contentType(),
				f8.contentType());
		assertEquals(200, reader.get(MEDIA + f1.id()).statusCode());
	}

	@Test
	@DisplayName("[media-files/R3-S22] Without a preview, or in another or a new session, the file is not found")
	void withoutAPreviewTheFileIsNotFound() {
		// given teacher A with a course link for "English B1" with an image item for F1
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		MediaRow f1 = createImageFile(teacherA, randomBytes(3000, 1), "image/png");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		place(teacherA, createLesson(teacherA, english, "Greetings", 1), f1);
		String token = shares.courseLink(teacherA, english);
		// and a teacher B who has not previewed the link
		TestClient teacherB = teacherClient("b@example.com");
		// and a teacher C who previewed it and then logs out and logs in again
		TestClient firstC = teacherClient("c@example.com");
		shares.grant(firstC, token);
		firstC.logout().then().statusCode(200);
		TestClient newC = loggedInAs("c@example.com");
		// and a teacher D
		TestClient teacherD = teacherClient("d@example.com");

		// when teacher D posts the preview with an unknown token
		Response unknownPreview = teacherD.post(PREVIEW, Map.of("token", TokenGenerator.generate()));
		Response bRead = teacherB.get(MEDIA + f1.id());
		Response bReadMatching = get(teacherB, f1, "If-None-Match", etagOf(f1));
		Response newCRead = newC.get(MEDIA + f1.id());
		Response dRead = teacherD.get(MEDIA + f1.id());
		Response endedSession = firstC.get(MEDIA + f1.id());

		// then B, C in the new session and D get the uniform 404, and the ended session gets 401
		assertEquals(404, unknownPreview.statusCode());
		assertUniformNotFound(teacherB,
				Map.of("B", bRead, "B with If-None-Match", bReadMatching, "C new session", newCRead, "D", dRead),
				f1.contentType());
		assertEquals(401, endedSession.statusCode());
		assertEquals("UNAUTHENTICATED", endedSession.jsonPath().getString("code"));
	}

	@Test
	@DisplayName("[media-files/R3-S23] A regenerated or disabled link, a deactivated owner or a deleted item ends the access at once")
	void revokedLinksEndTheAccessAtOnce() {
		// given teacher A with a course link C1 for "English B1" with an image item for F1
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacherAClient = loggedInAs("a@example.com");
		MediaRow f1 = createImageFile(teacherA, randomBytes(3000, 1), "image/png");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		Placed greetings = place(teacherA, createLesson(teacherA, english, "Greetings", 1), f1);
		String c1 = shares.courseLink(teacherA, english);
		// and a lesson link G1 for "Басни Крылова" with an image item for F3
		MediaRow f3 = createImageFile(teacherA, randomBytes(2000, 3), "image/png");
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		place(teacherA, fables, f3);
		String g1 = shares.lessonLink(teacherA, fables);
		// and a course link C2 of teacher D for a course with an image item for F9
		UUID teacherD = createTeacher("d@example.com", "teacher-pass-1");
		MediaRow f9 = createImageFile(teacherD, randomBytes(1500, 9), "image/png");
		UUID dCourse = createCourse(teacherD, "Deutsch A1", "de", "de");
		place(teacherD, createLesson(teacherD, dCourse, "Hallo", 1), f9);
		String c2 = shares.courseLink(teacherD, dCourse);
		// and teacher B who previewed all three 
		TestClient teacherB = teacherClient("b@example.com");
		shares.grant(teacherB, c1, g1, c2);
		TestClient admin = loggedInAdmin();

		// when teacher B first requests F1, F3 and F9
		Response firstF1 = teacherB.get(MEDIA + f1.id());
		Response firstF3 = teacherB.get(MEDIA + f3.id());
		Response firstF9 = teacherB.get(MEDIA + f9.id());
		// and teacher A regenerates C1, teacher A disables G1, the admin deactivates teacher D
		Response regenerated = teacherAClient.post("/api/teacher/courses/" + english + "/share-link");
		assertEquals(200, regenerated.statusCode());
		Response afterRegenerate = get(teacherB, f1, "If-None-Match", etagOf(f1));
		teacherAClient.delete("/api/teacher/courses/" + literature + "/lessons/" + fables + "/share-link")
				.then().statusCode(204);
		Response afterDisable = get(teacherB, f3, "If-None-Match", etagOf(f3));
		admin.post("/api/admin/teachers/" + teacherD + "/deactivate").then().statusCode(204);
		Response afterDeactivate = get(teacherB, f9, "If-None-Match", etagOf(f9));
		// and teacher B previews the new link of C1 and requests F1 again
		shares.grant(teacherB, tokenOf(regenerated));
		Response afterNewPreview = teacherB.get(MEDIA + f1.id());
		// and teacher A edits the item so that it uses another file F10
		MediaRow f10 = createImageFile(teacherA, randomBytes(1200, 10), "image/png");
		Map<String, Object> edit = new HashMap<>();
		edit.put("version", 1);
		edit.put("payload", Map.of("mediaId", f10.id().toString()));
		teacherAClient.patch("/api/teacher/courses/" + english + "/lessons/" + greetings.lesson() + "/parts/"
				+ greetings.part() + "/items/" + greetings.item(), edit).then().statusCode(200);
		Response editedF1 = get(teacherB, f1, "If-None-Match", etagOf(f1));
		Response editedF10 = teacherB.get(MEDIA + f10.id());

		// then before the steps F1, F3 and F9 are 200
		assertEquals(200, firstF1.statusCode(), "first F1");
		assertEquals(200, firstF3.statusCode(), "first F3");
		assertEquals(200, firstF9.statusCode(), "first F9");
		// and after each step the file is 404 without ETag, after the new preview F1 is 200, after the edit F1 is 404 and F10 is 200
		Map<String, Response> revoked = new LinkedHashMap<>();
		revoked.put("regenerated", afterRegenerate);
		revoked.put("disabled", afterDisable);
		revoked.put("deactivated", afterDeactivate);
		for (Map.Entry<String, Response> entry : revoked.entrySet()) {
			assertNotFound(entry.getValue(), entry.getKey());
		}
		assertEquals(200, afterNewPreview.statusCode());
		assertNotFound(editedF1, "edited F1");
		assertEquals(200, editedF10.statusCode());
	}

	@Test
	@DisplayName("[media-files/R3-S24] A preview stores only the hash of the token, and only for a valid link")
	void previewStoresOnlyTheHashOfAValidToken() {
		// given teacher A with a course link for "English B1" with the lesson "Greetings", and teachers B and C
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		createLesson(teacherA, english, "Greetings", 1);
		UUID other = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID outside = createLesson(teacherA, other, "Басни Крылова", 1);
		String token = shares.courseLink(teacherA, english);
		TestClient teacherB = teacherClient("b@example.com");
		TestClient teacherC = teacherClient("c@example.com");

		// when teacher B posts the preview with the valid token and the lesson endpoint with a lesson not in the course
		teacherB.post(PREVIEW, Map.of("token", token));
		teacherB.post(PREVIEW + "/lesson", Map.of("token", token, "lessonId", outside.toString()));
		// and teacher C posts the preview with an unknown token and with a blank token
		teacherC.post(PREVIEW, Map.of("token", TokenGenerator.generate()));
		teacherC.post(PREVIEW, Map.of("token", " "));

		// then teacher B's session holds exactly one entry, the SHA-256 hex of the token, and no attribute holds the token
		Session sessionB = shares.session(teacherB);
		assertEquals(List.of(ShareFixtures.sha256Hex(token)), sessionB.getAttribute(ShareGrants.SESSION_ATTRIBUTE));
		for (String name : sessionB.getAttributeNames()) {
			assertFalse(String.valueOf((Object) sessionB.getAttribute(name)).contains(token), name);
		}
		// and teacher C's session has no shareGrants attribute
		Session sessionC = shares.session(teacherC);
		assertNotNull(sessionC);
		assertNull(sessionC.getAttribute(ShareGrants.SESSION_ATTRIBUTE));
	}

	@Test
	@DisplayName("[media-files/R3-S25] The session keeps at most 20 link hashes and a repeated preview moves a hash to the newest position")
	void sessionKeepsAtMostTwentyHashes() {
		// given teacher A with 21 course links, each for a course with an image item for its own file
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		List<String> tokens = new ArrayList<>();
		List<MediaRow> files = new ArrayList<>();
		for (int i = 1; i <= 21; i++) {
			MediaRow file = createImageFile(teacherA, randomBytes(100, i), "image/png");
			UUID course = createCourse(teacherA, "Курс " + i, "ru", null);
			place(teacherA, createLesson(teacherA, course, "Урок " + i, 1), file);
			tokens.add(shares.courseLink(teacherA, course));
			files.add(file);
		}
		createTeacher("b@example.com", "teacher-pass-1");
		TestClient first = loggedInAs("b@example.com");

		// when teacher B previews L1 to L21 and requests F1 to F21
		for (String token : tokens) {
			first.post(PREVIEW, Map.of("token", token));
		}
		List<Integer> firstStatuses = statuses(first, files);
		// and in a new session previews L1 to L20, L1 again and L21, and requests F1 to F21
		TestClient second = loggedInAs("b@example.com");
		for (String token : tokens.subList(0, 20)) {
			second.post(PREVIEW, Map.of("token", token));
		}
		second.post(PREVIEW, Map.of("token", tokens.get(0)));
		second.post(PREVIEW, Map.of("token", tokens.get(20)));
		List<Integer> secondStatuses = statuses(second, files);

		// then in the first session F1 is 404 and F2 to F21 are 200
		List<Integer> expectedFirst = new ArrayList<>(List.of(404));
		expectedFirst.addAll(java.util.Collections.nCopies(20, 200));
		assertEquals(expectedFirst, firstStatuses);
		// and in the second session shareGrants holds 20 distinct hashes, F2 is 404 and the others are 200
		List<?> grants = (List<?>) shares.session(second).getAttribute(ShareGrants.SESSION_ATTRIBUTE);
		assertNotNull(grants);
		assertEquals(20, grants.stream().distinct().count());
		List<Integer> expectedSecond = new ArrayList<>(java.util.Collections.nCopies(21, 200));
		expectedSecond.set(1, 404);
		assertEquals(expectedSecond, secondStatuses);
	}

	private List<Integer> statuses(TestClient client, List<MediaRow> files) {
		List<Integer> statuses = new ArrayList<>();
		for (MediaRow file : files) {
			statuses.add(client.get(MEDIA + file.id()).statusCode());
		}
		return statuses;
	}
}
