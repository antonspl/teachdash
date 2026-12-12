package com.teachdash.media.api;

import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.media.support.MediaApiTest;
import com.teachdash.media.support.RecordingFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** media-files R3-S15 to R3-S19: who reads an answer file. */
class AnswerFileReadTest extends MediaApiTest {

	private static final String MEDIA = "/api/media/";

	private static byte[] recording(int size) {
		byte[] bytes = RecordingFixtures.webm(size);
		for (int i = 60; i < size; i++) {
			bytes[i] = (byte) (i * 31);
		}
		return bytes;
	}

	private UUID student(UUID teacher, String name, String email) {
		UUID student = createUser("STUDENT", name, email, "student-pass-1", true);
		assignStudent(teacher, student);
		return student;
	}

	private static Response get(TestClient client, Row file, String headerName, String headerValue) {
		return client.get(MEDIA + file.id(), Map.of(headerName, headerValue));
	}

	private static String etag(Row file) {
		return "\"" + file.sha256() + "\"";
	}

	private static void assertSafeHeaders(Response response, Row file) {
		assertEquals(file.contentType(), response.header("Content-Type"));
		assertEquals("nosniff", response.header("X-Content-Type-Options"));
		assertEquals("sandbox; default-src 'none'", response.header("Content-Security-Policy"));
		assertEquals("private, no-cache", response.header("Cache-Control"));
		assertEquals(etag(file), response.header("ETag"));
		assertEquals("inline", response.header("Content-Disposition"));
		assertEquals("bytes", response.header("Accept-Ranges"));
		assertNull(response.header("Pragma"));
		assertNull(response.header("Expires"));
		assertNull(response.header("Content-Encoding"));
	}

	private static void assertHidden(Response response) {
		response.then().statusCode(404)
				.body("code", org.hamcrest.Matchers.equalTo("NOT_FOUND"))
				.body("$", not(hasKey("errors")));
		assertNull(response.header("ETag"));
	}

	private static JsonNode bodyWithoutInstance(Response response) {
		var node = (tools.jackson.databind.node.ObjectNode) JsonMapper.builder().build().readTree(response.asString());
		node.remove("instance");
		return node;
	}

	/** A lesson of the teacher's course that is open for the students, holding an image item. */
	private UUID openLessonWithImageItem(UUID teacher, List<UUID> students) {
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID lesson = createLesson(teacher, course, "Present Simple", 1);
		UUID part = createPart(teacher, lesson, "Warm-up", 1);
		for (UUID student : students) {
			assignCourse(course, student);
			jdbc.sql(
					"insert into lesson_access (course_id, student_id, lesson_id, opened_at) values (:c, :s, :l, :now)")
					.param("c", course).param("s", student).param("l", lesson)
					.param("now", Timestamp.from(Instant.now(clock))).update();
		}
		return createItem(teacher, part, "image", "{\"mediaId\":\"" + UUID.randomUUID() + "\"}", 1);
	}

	@Test
	@DisplayName("[media-files/R3-S15] A student reads their own answer file with the safe headers, Range and ETag")
	void aStudentReadsTheirOwnAnswerFile() {
		// given a logged-in student Anna of teacher A with an answer file F of 3000 bytes (WebM, not linked yet)
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID anna = student(teacherA, "Anna", "anna@example.com");
		byte[] bytes = recording(3000);
		Row file = answerFiles().create(anna, teacherA, bytes);
		TestClient client = loggedInAs("anna@example.com");

		// when Anna requests GET /api/media/{F} with Accept-Encoding gzip, with Range bytes=100-199, with If-None-Match equal to its ETag, and with a non-matching If-Match
		Response whole = get(client, file, "Accept-Encoding", "gzip");
		Response range = get(client, file, "Range", "bytes=100-199");
		Response notModified = get(client, file, "If-None-Match", etag(file));
		Response preconditionFailed = get(client, file, "If-Match", "\"someothertag\"");

		// then the first response is 200 with a body equal to the stored bytes and the safe headers
		assertEquals(200, whole.statusCode());
		assertArrayEquals(bytes, whole.asByteArray());
		assertEquals("3000", whole.header("Content-Length"));
		assertEquals("audio/webm", whole.header("Content-Type"));
		assertSafeHeaders(whole, file);
		// and the second is 206 with the bytes 100 to 199 and Content-Range "bytes 100-199/3000"
		assertEquals(206, range.statusCode());
		assertArrayEquals(Arrays.copyOfRange(bytes, 100, 200), range.asByteArray());
		assertEquals("bytes 100-199/3000", range.header("Content-Range"));
		assertSafeHeaders(range, file);
		// and the third is 304 with an empty body and the same ETag
		assertEquals(304, notModified.statusCode());
		assertEquals(0, notModified.asByteArray().length);
		assertEquals(etag(file), notModified.header("ETag"));
		// and the fourth is 412 with an empty body
		assertEquals(412, preconditionFailed.statusCode());
		assertEquals(0, preconditionFailed.asByteArray().length);
	}

	@Test
	@DisplayName("[media-files/R3-S16] The teacher of the student listens, and loses access when the student is no longer theirs")
	void theTeacherOfTheStudentListensAndLosesAccessWhenTheStudentIsNoLongerTheirs() {
		// given a logged-in teacher A with the students Anna and Борис, an answer file F of Anna (WebM) and a second answer file G of Борис (MP4)
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID anna = student(teacherA, "Anna", "anna@example.com");
		UUID boris = student(teacherA, "Борис", "boris@example.com");
		byte[] fBytes = recording(3000);
		byte[] gBytes = RecordingFixtures.mp4("mp42", 2000);
		Row f = answerFiles().create(anna, teacherA, fBytes);
		Row g = answerFiles().create(boris, teacherA, gBytes, "audio/mp4", Instant.now(clock));
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");
		// and the ETag of F from Anna's first response
		Response annaFirst = annaClient.get(MEDIA + f.id());
		String etag = etag(f);

		// when teacher A requests F and G, with Range bytes=0-99 and with If-None-Match equal to the ETag
		Response fWhole = teacher.get(MEDIA + f.id());
		Response gWhole = teacher.get(MEDIA + g.id());
		Response fRange = get(teacher, f, "Range", "bytes=0-99");
		Response fNotModified = get(teacher, f, "If-None-Match", etag);
		// and then teacher A removes Anna from their students and requests F again, also with the If-None-Match
		teacher.delete("/api/teacher/students/" + anna).then().statusCode(204);
		Response fAfter = get(teacher, f, "If-None-Match", etag);
		Response gAfter = teacher.get(MEDIA + g.id());

		// then the first requests are 200 (the whole file, Content-Type "audio/webm" and "audio/mp4"), 206 and 304 as for the student
		assertEquals(200, annaFirst.statusCode());
		assertEquals(etag, annaFirst.header("ETag"));
		assertEquals(200, fWhole.statusCode());
		assertEquals("audio/webm", fWhole.header("Content-Type"));
		assertArrayEquals(fBytes, fWhole.asByteArray());
		assertEquals(200, gWhole.statusCode());
		assertEquals("audio/mp4", gWhole.header("Content-Type"));
		assertArrayEquals(gBytes, gWhole.asByteArray());
		assertEquals(206, fRange.statusCode());
		assertEquals(304, fNotModified.statusCode());
		// and after the removal the response for F is 404 NOT_FOUND with no ETag (not 304), although teacher_id is still teacher A's
		assertHidden(fAfter);
		assertEquals(teacherA, answerFiles().find(f.id()).orElseThrow().teacherId());
		// and G is still 200
		assertEquals(200, gAfter.statusCode());
	}

	@Test
	@DisplayName("[media-files/R3-S17] Nobody else reads an answer file, and no item link opens it")
	void nobodyElseReadsAnAnswerFileAndNoItemLinkOpensIt() {
		// given an answer file F of Anna (a student of teacher A, with a lesson open for her), another student Борис of teacher A and a student Вера of teacher B with lessons open for them, teacher B, an admin
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID anna = student(teacherA, "Anna", "anna@example.com");
		UUID boris = student(teacherA, "Борис", "boris@example.com");
		UUID vera = student(teacherB, "Вера", "vera@example.com");
		Row f = answerFiles().create(anna, teacherA, recording(500));
		UUID imageItem = openLessonWithImageItem(teacherA, List.of(anna, boris));
		openLessonWithImageItem(teacherB, List.of(vera));
		createAdmin("admin@example.com", "admin-password-1");
		// and a student of teacher A whose assignment was removed, a client with no session
		UUID removed = student(teacherA, "Зоя", "zoya@example.com");
		jdbc.sql("delete from teacher_students where student_id = :student").param("student", removed).update();
		// and an item_media row linking F to an image item in the lesson open for Anna and Борис (written directly to the database, since items refuse it)
		jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
				.param("item", imageItem).param("media", f.id()).update();
		// and a library file L of teacher A that no item references
		Row library = answerFiles().createLibrary(teacherA, new byte[400], Instant.now(clock));
		List<TestClient> others = List.of(
				loggedInAs("boris@example.com"),
				loggedInAs("vera@example.com"),
				loggedInAs("b@example.com"),
				loggedInAs("admin@example.com"),
				loggedInAs("zoya@example.com"));
		TestClient anonymous = newClient();
		TestClient annaClient = loggedInAs("anna@example.com");

		// when Борис, Вера, teacher B, the admin and the removed student each request GET /api/media/{F} (also with If-None-Match of its ETag)
		List<Response> hidden = new ArrayList<>();
		for (TestClient client : others) {
			hidden.add(client.get(MEDIA + f.id()));
			hidden.add(get(client, f, "If-None-Match", etag(f)));
		}
		hidden.add(others.get(0).get(MEDIA + UUID.randomUUID()));
		// and the client with no session requests it
		Response noSession = anonymous.get(MEDIA + f.id());
		// and Anna requests a library file L of teacher A that no item references
		Response libraryRead = annaClient.get(MEDIA + library.id());

		// then every response from a logged-in client is 404 NOT_FOUND with no errors property and no ETag
		assertEquals(11, hidden.size());
		for (Response response : hidden) {
			assertHidden(response);
		}
		// and none of the file's bytes or content type, and bodies equal apart from instance (also to the 404 of an unknown id)
		for (Response response : hidden) {
			assertEquals(bodyWithoutInstance(hidden.get(10)), bodyWithoutInstance(response));
			assertEquals(false, "audio/webm".equals(response.header("Content-Type")));
		}
		// and the one without a session is 401 UNAUTHENTICATED
		assertEquals(401, noSession.statusCode());
		assertEquals("UNAUTHENTICATED", noSession.jsonPath().getString("code"));
		// and Anna's request for L is 404 too
		assertHidden(libraryRead);
	}

	@Test
	@DisplayName("[media-files/R3-S18] A removed student still reads their own answer file, their former teacher no longer does")
	void aRemovedStudentStillReadsTheirOwnAnswerFile() {
		// given a teacher A with a student Anna and her answer file F (WebM) that teacher A read once with a 200
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID anna = student(teacherA, "Anna", "anna@example.com");
		byte[] bytes = recording(3000);
		Row f = answerFiles().create(anna, teacherA, bytes);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		Response teacherFirst = teacher.get(MEDIA + f.id());

		// when teacher A removes Anna from their students, and then Anna and teacher A each request GET /api/media/{F}
		teacher.delete("/api/teacher/students/" + anna).then().statusCode(204);
		Response annaRead = annaClient.get(MEDIA + f.id());
		Response teacherRead = teacher.get(MEDIA + f.id());

		// then Anna's response is 200 with the whole file
		assertEquals(200, teacherFirst.statusCode());
		assertEquals(200, annaRead.statusCode());
		assertArrayEquals(bytes, annaRead.asByteArray());
		// and teacher A's is 404 NOT_FOUND, although media_files.teacher_id is still teacher A's
		assertHidden(teacherRead);
		assertEquals(teacherA, answerFiles().find(f.id()).orElseThrow().teacherId());
	}

	@Test
	@DisplayName("[media-files/R3-S19] A student moved to another teacher does not open their old answer files for the new teacher")
	void aStudentMovedToAnotherTeacherDoesNotOpenTheirOldAnswerFilesForTheNewTeacher() {
		// given teacher A with a student Anna and her answer file F (WebM, teacher_id of teacher A) that Anna read once (its ETag known), a teacher B, and a clock that has not passed the cleanup grace
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID anna = student(teacherA, "Anna", "anna@example.com");
		byte[] bytes = recording(3000);
		Row f = answerFiles().create(anna, teacherA, bytes);
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient teacherAClient = loggedInAs("a@example.com");
		TestClient teacherBClient = loggedInAs("b@example.com");
		Response first = annaClient.get(MEDIA + f.id());
		String etag = etag(f);

		// when teacher A removes Anna from their students, teacher B adds Anna to theirs, and then teacher B, teacher A and Anna each request GET /api/media/{F} (teacher B also with If-None-Match equal to the ETag)
		teacherAClient.delete("/api/teacher/students/" + anna).then().statusCode(204);
		assignStudent(teacherB, anna);
		Response asTeacherB = teacherBClient.get(MEDIA + f.id());
		Response asTeacherBConditional = get(teacherBClient, f, "If-None-Match", etag);
		Response asTeacherA = teacherAClient.get(MEDIA + f.id());
		Response asAnna = annaClient.get(MEDIA + f.id());
		Response unknown = teacherBClient.get(MEDIA + UUID.randomUUID());

		// then teacher B's response is 404 NOT_FOUND with no errors property, no ETag, none of the file's bytes or content type, and a body equal apart from instance to the 404 of an unknown id (not 304)
		assertEquals(200, first.statusCode());
		for (Response response : List.of(asTeacherB, asTeacherBConditional)) {
			assertHidden(response);
			assertEquals(bodyWithoutInstance(unknown), bodyWithoutInstance(response));
			assertEquals(false, "audio/webm".equals(response.header("Content-Type")));
		}
		// and teacher A's response is 404 too
		assertHidden(asTeacherA);
		// and Anna's is 200 with the whole file
		assertEquals(200, asAnna.statusCode());
		assertArrayEquals(bytes, asAnna.asByteArray());
		// and media_files.teacher_id is still teacher A's
		assertEquals(teacherA, answerFiles().find(f.id()).orElseThrow().teacherId());
	}
}
