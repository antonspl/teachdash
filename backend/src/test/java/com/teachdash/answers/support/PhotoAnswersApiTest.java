package com.teachdash.answers.support;

import java.util.List;
import java.util.UUID;

import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.media.support.PhotoFixtures;

/**
 * Base of the tests that answer photo-answer items. It reuses the lesson, the student and the storage helpers of the
 * voice-recording tests; image answer files are written directly (the upload endpoint is not available to setup).
 */
public abstract class PhotoAnswersApiTest extends VoiceAnswersApiTest {

	/** A photo-answer item in the part with the given photo limit. */
	protected UUID photoItem(UUID teacher, UUID part, int position, int maxPhotos) {
		String payload = "{\"prompt\":\"Photograph your answer.\",\"maxPhotos\":" + maxPhotos + "}";
		return createItem(teacher, part, "photo-answer", payload, position, "Photo " + position);
	}

	/** A free image answer file (a PNG of 300 bytes) of the student for the teacher. */
	protected Row freePhoto(UUID student, UUID teacher) {
		return files().createImage(student, teacher, PhotoFixtures.png(300), "image/png");
	}

	protected static String idsBody(Object... mediaIds) {
		StringBuilder body = new StringBuilder("{\"mediaIds\": [");
		for (int i = 0; i < mediaIds.length; i++) {
			body.append(i == 0 ? "" : ", ").append('"').append(mediaIds[i]).append('"');
		}
		return body.append("]}").toString();
	}

	protected static String idsBody(List<UUID> mediaIds) {
		return idsBody(mediaIds.toArray());
	}
}
