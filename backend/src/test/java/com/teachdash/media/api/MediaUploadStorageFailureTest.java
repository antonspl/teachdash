package com.teachdash.media.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.Import;

import com.teachdash.media.support.FailingPutStorageConfig;
import com.teachdash.media.support.MediaApiTest;
import com.teachdash.media.support.MediaFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** media-files R1-S10, with a storage whose put throws after some bytes. */
@Import(FailingPutStorageConfig.class)
class MediaUploadStorageFailureTest extends MediaApiTest {

	@Test
	@DisplayName("[media-files/R1-S10] A failed storage write leaves no row and no usage")
	void failedStorageWriteLeavesNothing() {
		// given a logged-in teacher A and a storage whose put throws after some bytes
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		byte[] png = MediaFixtures.padded(MediaFixtures.png(), 500);

		// when teacher A uploads a valid PNG
		Response response = teacher.postMultipart("/api/teacher/media", "file", "a.png", "image/png", png);

		// then the response is 500 INTERNAL_ERROR without a stack trace, and nothing is left
		assertEquals(500, response.statusCode());
		assertEquals("INTERNAL_ERROR", response.jsonPath().getString("code"));
		assertFalse(response.asString().contains("Exception"));
		assertFalse(response.asString().contains("at com.teachdash"));
		assertEquals(0, countRows("media_files"));
		assertEquals(List.of(), storedKeys());
		assertEquals(List.of(), tempFiles());
		assertEquals(0, usedBytes(teacherA));
	}
}
