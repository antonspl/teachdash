package com.teachdash.media.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;

import com.teachdash.media.support.MediaApiTest;
import com.teachdash.media.support.MediaFixtures;
import com.teachdash.media.support.RecordingFileStorage;
import com.teachdash.media.support.RecordingStorageConfig;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** media-files R2-S10, with a storage that records every write. */
@Import(RecordingStorageConfig.class)
class MediaQuotaPrecheckTest extends MediaApiTest {

	@Autowired
	private RecordingFileStorage storage;

	@Test
	@DisplayName("[media-files/R2-S10] An upload over the quota is rejected before any write")
	void overQuotaIsRejectedBeforeAnyWrite() {
		// given a logged-in teacher A whose library holds 4900 bytes, and a storage that records every write
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		createAudioFile(teacherA, new byte[4900], "audio/mpeg");
		storage.clear();

		// when teacher A uploads a valid PNG of 101 bytes
		Response response = teacher.postMultipart("/api/teacher/media", "file", "a.png", "image/png",
				MediaFixtures.padded(MediaFixtures.png(), 101));

		// then the response is 409 MEDIA_QUOTA_EXCEEDED with limitBytes 5000, and the storage got no write and holds no temp file
		assertEquals(409, response.statusCode());
		assertEquals("MEDIA_QUOTA_EXCEEDED", response.jsonPath().getString("code"));
		assertEquals(5000, response.jsonPath().getInt("limitBytes"));
		assertTrue(storage.puts().isEmpty());
		assertEquals(List.of(), tempFiles());
	}
}
