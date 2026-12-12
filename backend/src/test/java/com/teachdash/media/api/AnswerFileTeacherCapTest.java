package com.teachdash.media.api;

import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.media.support.AnswerFiles;
import com.teachdash.media.support.MediaApiTest;
import com.teachdash.media.support.RecordingFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** media-files R4-S12, R4-S14 and R4-S15: the teacher's cap on the answer files of all their students (4000 bytes in the test profile). */
class AnswerFileTeacherCapTest extends MediaApiTest {

	private UUID student(UUID teacher, String name, String email) {
		UUID student = createUser("STUDENT", name, email, "student-pass-1", true);
		if (teacher != null) {
			assignStudent(teacher, student);
		}
		return student;
	}

	private void files(UUID student, UUID teacher, int... sizes) {
		for (int size : sizes) {
			answerFiles().create(student, teacher, RecordingFixtures.webm(size));
		}
	}

	private static Response upload(TestClient client, int size) {
		return AnswerFiles.upload(client, RecordingFixtures.webm(size));
	}

	private void assertCapRefusal(Response response) {
		response.then().statusCode(409)
				.body("code", org.hamcrest.Matchers.equalTo("MEDIA_QUOTA_EXCEEDED"))
				.body("$", not(hasKey("limitBytes")))
				.body("$", not(hasKey("errors")));
		for (Map.Entry<String, Object> entry : response.jsonPath().<String, Object>getMap("$").entrySet()) {
			assertFalse(entry.getValue() instanceof Number && !entry.getKey().equals("status"),
					"number in " + entry.getKey());
		}
		assertEquals(List.of(), answerFiles().tempFiles());
	}

	@Test
	@DisplayName("[media-files/R4-S12] The teacher's answer cap counts the answer files of all their students, also removed ones, and not the library")
	void theTeachersAnswerCapCountsAllTheirStudentsAndNotTheLibrary() {
		// given the test limits and a teacher answer cap of 4000 bytes, teacher A with the students Борис (answer files of 900 bytes) and Вера (none) and a removed student Anna whose answer files of 3000 bytes are not yet cleaned
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID boris = student(teacherA, "Борис", "boris@example.com");
		student(teacherA, "Вера", "vera@example.com");
		UUID anna = student(null, "Anna", "anna@example.com");
		files(boris, teacherA, 900);
		files(anna, teacherA, 1000, 1000, 1000);
		// and a library of teacher A holding 4900 bytes, and a student Глеб of teacher B with answer files of 3000 bytes
		answerFiles().createLibrary(teacherA, new byte[4900], Instant.now(clock));
		UUID gleb = student(teacherB, "Глеб", "gleb@example.com");
		files(gleb, teacherB, 1000, 1000, 1000);
		TestClient vera = loggedInAs("vera@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");
		long rows = countRows("media_files");
		int keys = answerFiles().storedKeys().size();

		// when Вера uploads a valid WebM of 101 bytes and then one of 100 bytes, and then Борис uploads one of 100 bytes
		Response first = upload(vera, 101);
		long rowsAfterFirst = countRows("media_files");
		int keysAfterFirst = answerFiles().storedKeys().size();
		Response second = upload(vera, 100);
		long cap = jdbc.sql(
				"select coalesce(sum(size_bytes), 0) from media_files where student_id is not null and teacher_id = :teacher")
				.param("teacher", teacherA).query(Long.class).single();
		long rowsAfterSecond = countRows("media_files");
		int keysAfterSecond = answerFiles().storedKeys().size();
		Response third = upload(borisClient, 100);

		// then the first response is 409 MEDIA_QUOTA_EXCEEDED with no limitBytes and no errors property and no number from the other students' usage, with no row and nothing stored
		assertCapRefusal(first);
		assertEquals(rows, rowsAfterFirst);
		assertEquals(keys, keysAfterFirst);
		// and the second is 201 (the answer files of teacher A then hold exactly 4000 bytes)
		second.then().statusCode(201);
		assertEquals(4000, cap);
		assertEquals(rows + 1, rowsAfterSecond);
		assertEquals(keys + 1, keysAfterSecond);
		// and the third is 409 of the same shape
		assertCapRefusal(third);
		assertEquals(rows + 1, countRows("media_files"));
		assertEquals(keys + 1, answerFiles().storedKeys().size());
	}

	@Test
	@DisplayName("[media-files/R4-S14] When the student quota and the teacher cap are both exceeded, the student quota answer is returned")
	void whenBothAreExceededTheStudentQuotaAnswerIsReturned() {
		// given the test limits, a logged-in student Anna of teacher A whose answer files hold 2950 bytes, a student Борис of teacher A whose answer files hold 1000 bytes (3950 in all, cap 4000)
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID anna = student(teacherA, "Anna", "anna@example.com");
		UUID boris = student(teacherA, "Борис", "boris@example.com");
		files(anna, teacherA, 1000, 1000, 950);
		files(boris, teacherA, 1000);
		TestClient annaClient = loggedInAs("anna@example.com");
		long rows = countRows("media_files");
		int keys = answerFiles().storedKeys().size();

		// when Anna uploads a valid WebM of 101 bytes
		Response response = upload(annaClient, 101);

		// then the response is 409 MEDIA_QUOTA_EXCEEDED with limitBytes 3000 and no errors property
		response.then().statusCode(409)
				.body("code", org.hamcrest.Matchers.equalTo("MEDIA_QUOTA_EXCEEDED"))
				.body("limitBytes", org.hamcrest.Matchers.equalTo(3000))
				.body("$", not(hasKey("errors")));
		// and nothing is stored
		assertEquals(rows, countRows("media_files"));
		assertEquals(keys, answerFiles().storedKeys().size());
		assertEquals(List.of(), answerFiles().tempFiles());
	}

	@Test
	@DisplayName("[media-files/R4-S15] An upload that brings the teacher's answer total to exactly the cap succeeds, one byte over is refused")
	void anUploadToExactlyTheCapSucceedsAndOneByteOverIsRefused() {
		// given the test limits, teacher A whose answer files hold 3899 bytes (a removed student Anna's 3000 and Борис's 899) and a student Вера of teacher A with no earlier files
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID anna = student(null, "Anna", "anna@example.com");
		UUID boris = student(teacherA, "Борис", "boris@example.com");
		student(teacherA, "Вера", "vera@example.com");
		files(anna, teacherA, 1000, 1000, 1000);
		files(boris, teacherA, 899);
		TestClient vera = loggedInAs("vera@example.com");
		long rows = countRows("media_files");
		int keys = answerFiles().storedKeys().size();

		// when Вера uploads the file of 102 bytes, then the one of 101 bytes, then the one of 100 bytes
		Response first = upload(vera, 102);
		long rowsAfterFirst = countRows("media_files");
		int keysAfterFirst = answerFiles().storedKeys().size();
		Response second = upload(vera, 101);
		long total = jdbc.sql(
				"select coalesce(sum(size_bytes), 0) from media_files where student_id is not null and teacher_id = :teacher")
				.param("teacher", teacherA).query(Long.class).single();
		Response third = upload(vera, 100);

		// then the first response is 409 MEDIA_QUOTA_EXCEEDED (the total would be 4001) with no limitBytes and no errors property and nothing stored
		assertCapRefusal(first);
		assertEquals(rows, rowsAfterFirst);
		assertEquals(keys, keysAfterFirst);
		// and the second is 201 and the answer files of teacher A then hold exactly 4000 bytes
		second.then().statusCode(201);
		assertEquals(4000, total);
		// and the third is 409 of the same shape as the first
		assertCapRefusal(third);
		assertEquals(rows + 1, countRows("media_files"));
		assertEquals(keys + 1, answerFiles().storedKeys().size());
	}
}
