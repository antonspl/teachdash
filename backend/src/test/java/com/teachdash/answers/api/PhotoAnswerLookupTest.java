package com.teachdash.answers.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import com.teachdash.answers.support.PhotoAnswersApiTest;
import com.teachdash.items.domain.AnswerFileLookup;
import com.teachdash.media.support.AnswerFiles.Link;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** item-photo-answer R2-S12 and R2-S13: which entries are looked up. A spy on the lookup counts the calls. */
class PhotoAnswerLookupTest extends PhotoAnswersApiTest {

	@MockitoSpyBean
	private AnswerFileLookup lookup;

	private long lookups() {
		return Mockito.mockingDetails(lookup).getInvocations().stream()
				.filter(invocation -> invocation.getMethod().getName().equals("isFreeAnswerFile"))
				.count();
	}

	@Test
	@DisplayName("[item-photo-answer/R2-S12] A list over the limit reports only TOO_LONG, whatever its entries are, and no entry is looked up")
	void aListOverTheLimitReportsOnlyTooLongAndNoEntryIsLookedUp() {
		// given a logged-in student Anna with a photo-answer item (maxPhotos 2) of an open lesson
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID item = photoItem(teacher, open.part(), 1, 2);
		// and free image answer files F1, F2 and F3 of hers, a log capture, and a Spring spy bean on AnswerFileLookup that counts the calls
		Row f1 = freePhoto(open.student(), teacher);
		Row f2 = freePhoto(open.student(), teacher);
		Row f3 = freePhoto(open.student(), teacher);
		TestClient anna = loggedInAs("anna@example.com");
		String unknown = UUID.randomUUID().toString();
		String manyUnknown = "{\"mediaIds\": [" + ("\"" + unknown + "\", ").repeat(999) + "\"" + unknown + "\"]}";

		try (LogCapture log = new LogCapture()) {
			// when Anna first submits [F1] as a control
			Response control = submitRaw(anna, open.course(), open.lesson(), item, idsBody(f1.id()));
			long afterControl = lookups();
			// and then submits {"mediaIds": [...]} with the four lists of the scenario
			List<Response> responses = new ArrayList<>();
			responses.add(submitRaw(anna, open.course(), open.lesson(), item, idsBody(f1.id(), f2.id(), f3.id())));
			responses.add(submitRaw(anna, open.course(), open.lesson(), item, "{\"mediaIds\": [\"abc\", 5, null]}"));
			responses.add(submitRaw(anna, open.course(), open.lesson(), item,
					"{\"mediaIds\": [\"" + f1.id() + "\", \"" + f1.id() + "\", \"" + unknown + "\"]}"));
			responses.add(submitRaw(anna, open.course(), open.lesson(), item, manyUnknown));

			// then the control is 200 and the counter then reads more than 0 (so the spy counts)
			control.then().statusCode(200).body("result", equalTo("unchecked"));
			assertTrue(afterControl > 0, "the spy counts the calls");
			// and every other response is 400 VALIDATION_FAILED with errors exactly mediaIds TOO_LONG
			assertEquals(4, responses.size());
			for (Response response : responses) {
				assertErrors(response, List.of(error("mediaIds", "TOO_LONG")), unknown, f1.id().toString(),
						f2.id().toString(),
						f3.id().toString());
			}
			// and the bodies are equal apart from instance
			for (Response response : responses) {
				assertEquals(bodyOf(responses.get(0)), bodyOf(response));
			}
			// and no entry is looked up (the counter does not grow after the control)
			assertEquals(afterControl, lookups());
			assertFalse(log.text().contains(unknown), "the log echoes an entry");
		}
		// and answers and answer_media have only the control's link F1 for Anna
		assertEquals(1, countAnswers());
		assertEquals(List.of(new Link(open.student(), item, f1.id())), files().links());
	}

	@Test
	@DisplayName("[item-photo-answer/R2-S13] Non-string entries and repeats are reported at their own index, one error per entry")
	void nonStringEntriesAndRepeatsAreReportedAtTheirOwnIndex() {
		// given a logged-in student Anna with a photo-answer item (maxPhotos 5) of an open lesson, a free image answer file F1 of hers, a random unknown uuid U and the spy bean on AnswerFileLookup
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID item = photoItem(teacher, open.part(), 1, 5);
		Row f1 = freePhoto(open.student(), teacher);
		String u = UUID.randomUUID().toString();
		TestClient anna = loggedInAs("anna@example.com");
		String id = f1.id().toString();

		// when Anna submits {"mediaIds": [...]} with (a) ["<F1>", 5, null, {}, ["<F1>"]]
		long before = lookups();
		Response a = submitRaw(anna, open.course(), open.lesson(), item,
				"{\"mediaIds\": [\"" + id + "\", 5, null, {}, [\"" + id + "\"]]}");
		long afterA = lookups();
		// and (b) ["<U>", "<U>"]
		Response b = submitRaw(anna, open.course(), open.lesson(), item, idsBody(u, u));
		long afterB = lookups();
		// and (c) ["<F1>", "<U>", "<F1>", "<U>"]
		Response c = submitRaw(anna, open.course(), open.lesson(), item, idsBody(id, u, id, u));
		long afterC = lookups();

		// then all are 400 VALIDATION_FAILED with errors exactly mediaIds[1] to mediaIds[4] INVALID_FORMAT for (a)
		assertErrors(a, List.of(error("mediaIds[1]", "INVALID_FORMAT"), error("mediaIds[2]", "INVALID_FORMAT"),
				error("mediaIds[3]", "INVALID_FORMAT"), error("mediaIds[4]", "INVALID_FORMAT")));
		// and mediaIds[0] and mediaIds[1] for (b)
		assertErrors(b, List.of(error("mediaIds[0]", "INVALID_FORMAT"), error("mediaIds[1]", "INVALID_FORMAT")));
		// and mediaIds[1], mediaIds[2] and mediaIds[3] for (c), sorted by index
		assertErrors(c, List.of(error("mediaIds[1]", "INVALID_FORMAT"), error("mediaIds[2]", "INVALID_FORMAT"),
				error("mediaIds[3]", "INVALID_FORMAT")));
		// and the counter grows by exactly the entries that are strings and not repeats (1 for (a), 1 for (b), 2 for (c))
		assertEquals(1, afterA - before);
		assertEquals(1, afterB - afterA);
		assertEquals(2, afterC - afterB);
		// and answers and answer_media have no row for Anna
		assertEquals(0, countAnswers());
		assertEquals(0, countRows("answer_media"));
		b.then().body(not(containsString(u)));
	}
}
