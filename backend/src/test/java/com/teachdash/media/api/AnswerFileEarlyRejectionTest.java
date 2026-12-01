package com.teachdash.media.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.media.support.MediaApiTest;
import com.teachdash.media.support.RawUpload;
import com.teachdash.media.support.RawUpload.Result;
import com.teachdash.media.support.RecordingFixtures;
import com.teachdash.support.TestClient;

import io.restassured.path.json.JsonPath;

/** media-files R4-S11 and R4-S13: the Content-Length check of the student upload, over a raw socket. */
class AnswerFileEarlyRejectionTest extends MediaApiTest {

	private UUID student(UUID teacher, String name, String email) {
		UUID student = createUser("STUDENT", name, email, "student-pass-1", true);
		assignStudent(teacher, student);
		return student;
	}

	private void assertTooLarge(Result result, String what) {
		assertEquals(413, result.status(), what + " (-1 means no response within the timeout)");
		JsonPath body = JsonPath.from(result.body());
		assertEquals("FILE_TOO_LARGE", body.getString("code"), what);
		assertEquals(1000, body.getInt("limitBytes"), what);
		assertFalse(body.getMap("$").containsKey("errors"), what);
	}

	private void assertNothingStored() {
		assertEquals(0, countRows("media_files"));
		assertEquals(List.of(), answerFiles().storedKeys());
		assertEquals(List.of(), answerFiles().tempFiles());
	}

	@Test
	@DisplayName("[media-files/R4-S11] A request announced as too large by its Content-Length is refused before its body is read")
	void aRequestAnnouncedAsTooLargeIsRefusedBeforeItsBodyIsRead() {
		// given the test limits (answer file 1000 bytes, allowance 100, threshold 1100, multipart limit 2500), a logged-in student Anna of teacher A, and a chunked upload of a valid WebM of 1001 bytes
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		student(teacherA, "Anna", "anna@example.com");
		TestClient anna = loggedInAs("anna@example.com");
		byte[] chunkedFile = RecordingFixtures.webm(1001);
		byte[] partial = Arrays.copyOf(RawUpload.multipartBody(RecordingFixtures.webm(2000)), 500);

		// when a raw socket test sends the headers of a multipart upload by Anna with Content-Length 1101, then another with 2400, then one with 2400 and a partial body, each with no further bytes, and reads the response within a timeout
		Result over = RawUpload.sendDeclared(port, anna, true, 1101, new byte[0]);
		Result overMultipart = RawUpload.sendDeclared(port, anna, true, 2400, new byte[0]);
		Result partialBody = RawUpload.sendDeclared(port, anna, true, 2400, partial);
		// and Anna sends the chunked upload
		Result chunked = RawUpload.sendChunked(port, anna, chunkedFile);

		// then each of the three raw responses is 413 FILE_TOO_LARGE with limitBytes 1000 and no errors property, received within the timeout while the body is still unsent
		assertTooLarge(over, "Content-Length 1101");
		assertTooLarge(overMultipart, "Content-Length 2400");
		assertTooLarge(partialBody, "Content-Length 2400 with a partial body");
		// and the chunked upload is 413 FILE_TOO_LARGE with limitBytes 1000 from the existing size check
		assertTooLarge(chunked, "chunked upload");
		// and nothing is stored in the storage or in media_files for any of them
		assertNothingStored();
	}

	@Test
	@DisplayName("[media-files/R4-S13] A Content-Length over the threshold is checked only after authentication, role, CSRF and the teacher lookup")
	void aContentLengthOverTheThresholdIsCheckedOnlyAfterAuthenticationRoleCsrfAndTheTeacherLookup() {
		// given the test limits of R4-S11, a logged-in student Anna of teacher A, a logged-in student Вера with no teacher, a logged-in teacher A, and a client with no session
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		student(teacherA, "Anna", "anna@example.com");
		UUID vera = student(teacherA, "Вера", "vera@example.com");
		jdbc.sql("delete from teacher_students where student_id = :student").param("student", vera).update();
		TestClient anna = loggedInAs("anna@example.com");
		TestClient annaWithoutCsrf = loggedInAs("anna@example.com");
		TestClient veraClient = loggedInAs("vera@example.com");
		TestClient teacher = loggedInAs("a@example.com");
		TestClient anonymous = newClient();

		// when each of them sends the headers of a multipart upload with Content-Length 2400 and no body (Anna also once without the CSRF header, the others with it), and a raw socket test reads each response within a timeout
		Result noSession = RawUpload.sendDeclared(port, anonymous, true, 2400, new byte[0]);
		Result asTeacher = RawUpload.sendDeclared(port, teacher, true, 2400, new byte[0]);
		Result noTeacher = RawUpload.sendDeclared(port, veraClient, true, 2400, new byte[0]);
		Result noCsrf = RawUpload.sendDeclared(port, annaWithoutCsrf, false, 2400, new byte[0]);
		Result allowed = RawUpload.sendDeclared(port, anna, true, 2400, new byte[0]);

		// then the responses are 401 UNAUTHENTICATED for the client with no session
		assertEquals(401, noSession.status(), "no session (-1 means no response within the timeout)");
		assertEquals("UNAUTHENTICATED", JsonPath.from(noSession.body()).getString("code"));
		// and 403 FORBIDDEN for teacher A
		assertEquals(403, asTeacher.status(), "teacher (-1 means no response within the timeout)");
		assertEquals("FORBIDDEN", JsonPath.from(asTeacher.body()).getString("code"));
		// and 404 NOT_FOUND for Вера
		assertEquals(404, noTeacher.status(), "student with no teacher (-1 means no response within the timeout)");
		assertEquals("NOT_FOUND", JsonPath.from(noTeacher.body()).getString("code"));
		// and 403 CSRF_INVALID for Anna without the header
		assertEquals(403, noCsrf.status(), "no CSRF header (-1 means no response within the timeout)");
		assertEquals("CSRF_INVALID", JsonPath.from(noCsrf.body()).getString("code"));
		// and 413 FILE_TOO_LARGE with limitBytes 1000 only for Anna with the header
		assertTooLarge(allowed, "Anna with the CSRF header");
		// and nothing is stored
		assertNothingStored();
	}
}
