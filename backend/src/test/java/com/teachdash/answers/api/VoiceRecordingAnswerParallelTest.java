package com.teachdash.answers.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.answers.support.VoiceAnswersApiTest;
import com.teachdash.media.support.AnswerFiles;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.media.support.RecordingFixtures;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** item-voice-recording R2: a student's parallel requests (R2-S5, R2-S10). */
class VoiceRecordingAnswerParallelTest extends VoiceAnswersApiTest {

	private static final int ROUNDS = 5;

	@Test
	@DisplayName("[item-voice-recording/R2-S5] Parallel submits of one file: for two items exactly one link, for one item both succeed")
	void parallelSubmitsOfOneFile() throws Exception {
		// given a logged-in student Anna with two voice-recording items I1 and I2 of an open lesson per round and, in each round, a fresh free answer file F1 of hers
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna", "anna@example.com");
		TestClient anna = loggedInAs("anna@example.com");
		int position = 1;

		// when in several rounds Anna submits F1 to I1 and to I2 in parallel
		for (int round = 0; round < ROUNDS; round++) {
			UUID i1 = voiceItem(teacher, open.part(), position++);
			UUID i2 = voiceItem(teacher, open.part(), position++);
			Row f1 = files().create(open.student(), teacher, RecordingFixtures.webm(300));
			List<Response> responses = Parallel.run(List.of(
					() -> submitRaw(anna, open.course(), open.lesson(), i1, mediaBody(f1.id())),
					() -> submitRaw(anna, open.course(), open.lesson(), i2, mediaBody(f1.id()))));

			// then in each round exactly one response is 200 and the other is 400 VALIDATION_FAILED at mediaId INVALID_FORMAT, none is 500
			long ok = responses.stream().filter(response -> response.statusCode() == 200).count();
			assertEquals(1, ok, "round " + round);
			for (Response response : responses) {
				if (response.statusCode() != 200) {
					assertErrors(response, List.of(error("mediaId", "INVALID_FORMAT")));
				}
			}
			// and answer_media has exactly one row for F1 and the answer of the refused item has no row
			assertEquals(1, files().linkCount(f1.id()), "round " + round);
			int winner = responses.get(0).statusCode() == 200 ? 0 : 1;
			UUID refused = winner == 0 ? i2 : i1;
			assertNull(readAnswer(open.student(), refused), "round " + round);
		}

		// and in several other rounds Anna submits F1 to I1 twice in parallel
		for (int round = 0; round < ROUNDS; round++) {
			UUID i1 = voiceItem(teacher, open.part(), position++);
			Row f1 = files().create(open.student(), teacher, RecordingFixtures.webm(300));
			Callable<Response> submit = () -> submitRaw(anna, open.course(), open.lesson(), i1, mediaBody(f1.id()));
			List<Response> responses = Parallel.run(List.of(submit, submit));

			// then in each round of the second kind both responses are 200
			for (Response response : responses) {
				response.then().statusCode(200).body("result", equalTo("unchecked"));
			}
			// and answers has one row for I1 and answer_media has exactly one row for F1
			assertEquals(1, readAnswers().stream().filter(row -> row.itemId().equals(i1)).count(), "round " + round);
			assertEquals(1, files().linkCount(f1.id()), "round " + round);
		}
	}

	@Test
	@DisplayName("[item-voice-recording/R2-S10] A parallel upload and submit by the same student both succeed")
	void aParallelUploadAndSubmitBothSucceed() throws Exception {
		// given a logged-in student Anna with a voice-recording item of an open lesson, an answer file F1 of hers, a valid WebM to upload, and the test limits
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID item = voiceItem(teacher, open.part(), 1);
		Row f1 = files().create(open.student(), teacher, RecordingFixtures.webm(500));
		byte[] webm = RecordingFixtures.webm(300);
		TestClient anna = loggedInAs("anna@example.com");

		// when in several rounds Anna uploads the WebM and submits F1 to the item in parallel
		for (int round = 1; round <= ROUNDS; round++) {
			List<Response> responses = Parallel.run(List.of(
					() -> AnswerFiles.upload(anna, webm),
					() -> submitRaw(anna, open.course(), open.lesson(), item, mediaBody(f1.id()))));

			// then in each round the upload is 201 and the submit is 200 unchecked, none is 500
			responses.get(0).then().statusCode(201);
			responses.get(1).then().statusCode(200).body("result", equalTo("unchecked"));
			// and the new file has its row
			UUID uploaded = UUID.fromString(responses.get(0).path("id"));
			assertEquals(true, files().rowExists(uploaded), "round " + round);
			// and answer_media has exactly one row for F1, and Anna's answer files hold the sizes of the files that exist
			assertEquals(1, files().linkCount(f1.id()), "round " + round);
			assertEquals(500 + 300L * round, files().usedBytes(open.student()), "round " + round);
		}
	}
}
