package com.teachdash.media.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.Import;

import com.teachdash.media.support.FailingInsertRepositoryConfig;
import com.teachdash.media.support.MediaApiTest;
import com.teachdash.media.support.MediaFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** media-files R1-S11, with a repository whose insert throws. */
@Import(FailingInsertRepositoryConfig.class)
class MediaUploadInsertFailureTest extends MediaApiTest {

	@Test
	@DisplayName("[media-files/R1-S11] A failed row insert leaves bytes at most, never a row without bytes")
	void failedInsertLeavesNoRow() {
		// given a logged-in teacher A and a repository whose insert throws
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A uploads a valid PNG
		Response response = teacher.postMultipart(
				"/api/teacher/media", "file", "a.png", "image/png", MediaFixtures.png());

		// then the response is 500 INTERNAL_ERROR without a stack trace, and there is no row, no usage and no bytes
		assertEquals(500, response.statusCode());
		assertEquals("INTERNAL_ERROR", response.jsonPath().getString("code"));
		assertFalse(response.asString().contains("Exception"));
		assertFalse(response.asString().contains("at com.teachdash"));
		assertEquals(0, countRows("media_files"));
		assertEquals(0, usedBytes(teacherA));
		assertEquals(java.util.List.of(), storedKeys());
		assertEquals(java.util.List.of(), tempFiles());
	}
}
