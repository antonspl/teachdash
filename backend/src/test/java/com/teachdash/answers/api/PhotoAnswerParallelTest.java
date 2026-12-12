package com.teachdash.answers.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.answers.support.PhotoAnswersApiTest;
import com.teachdash.media.support.AnswerFiles.Link;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** item-photo-answer R2-S8: a student's parallel submits. */
class PhotoAnswerParallelTest extends PhotoAnswersApiTest {

	private static final int ROUNDS = 5;

	@Test
	@DisplayName("[item-photo-answer/R2-S8] Parallel submits: a photo of two items gets exactly one link, the same item twice gets two successes")
	void parallelSubmitsOfPhotos() throws Exception {
		// given a logged-in student Anna with two photo-answer items I1 and I2 (maxPhotos 3) of an open lesson per round and, in each round, fresh free image answer files F1 and F2 of hers
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna", "anna@example.com");
		TestClient anna = loggedInAs("anna@example.com");
		int position = 1;

		// when in several rounds Anna submits [F1, F2] to I1 and [F2] to I2 in parallel
		for (int round = 0; round < ROUNDS; round++) {
			UUID i1 = photoItem(teacher, open.part(), position++, 3);
			UUID i2 = photoItem(teacher, open.part(), position++, 3);
			Row f1 = freePhoto(open.student(), teacher);
			Row f2 = freePhoto(open.student(), teacher);
			List<Response> responses = Parallel.run(List.of(
					() -> submitRaw(anna, open.course(), open.lesson(), i1, idsBody(f1.id(), f2.id())),
					() -> submitRaw(anna, open.course(), open.lesson(), i2, idsBody(f2.id()))));

			// then in each round exactly one response is 200 and the other is 400 VALIDATION_FAILED INVALID_FORMAT at its mediaIds[i], none is 500
			long ok = responses.stream().filter(response -> response.statusCode() == 200).count();
			assertEquals(1, ok, "round " + round);
			boolean firstWon = responses.get(0).statusCode() == 200;
			Response lost = responses.get(firstWon ? 1 : 0);
			assertErrors(lost, List.of(error(firstWon ? "mediaIds[0]" : "mediaIds[1]", "INVALID_FORMAT")));
			// and answer_media holds only the links of the answer that won, never F2 twice
			Set<Link> expected = firstWon
					? Set.of(new Link(open.student(), i1, f1.id()), new Link(open.student(), i1, f2.id()))
					: Set.of(new Link(open.student(), i2, f2.id()));
			assertEquals(expected, Set.copyOf(linksOf(i1, i2)), "round " + round);
			assertEquals(expected.size(), linksOf(i1, i2).size(), "round " + round);
			assertEquals(1, files().linkCount(f2.id()), "round " + round);
		}

		// and in several other rounds Anna submits [F1, F2] to I1 twice in parallel
		for (int round = 0; round < ROUNDS; round++) {
			UUID i1 = photoItem(teacher, open.part(), position++, 3);
			Row f1 = freePhoto(open.student(), teacher);
			Row f2 = freePhoto(open.student(), teacher);
			Callable<Response> submit = () -> submitRaw(anna, open.course(), open.lesson(), i1,
					idsBody(f1.id(), f2.id()));
			List<Response> responses = Parallel.run(List.of(submit, submit));

			// then in each round of the second kind both responses are 200
			for (Response response : responses) {
				response.then().statusCode(200).body("result", equalTo("unchecked"));
			}
			// and answers has one row for I1 and answer_media has exactly two rows for F1 and F2
			assertEquals(1, readAnswers().stream().filter(row -> row.itemId().equals(i1)).count(), "round " + round);
			assertEquals(Set.of(new Link(open.student(), i1, f1.id()), new Link(open.student(), i1, f2.id())),
					Set.copyOf(linksOf(i1)), "round " + round);
			assertEquals(2, linksOf(i1).size(), "round " + round);
		}
	}

	private List<Link> linksOf(UUID... items) {
		Set<UUID> wanted = Set.of(items);
		return files().links().stream().filter(link -> wanted.contains(link.itemId())).toList();
	}
}
