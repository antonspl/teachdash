package com.teachdash.items.api;

import static com.teachdash.support.EchoCheck.assertAbsent;
import static com.teachdash.items.support.ImagePayloads.EMOJI;
import static com.teachdash.items.support.ImagePayloads.json;
import static com.teachdash.items.support.ImagePayloads.payload;
import static com.teachdash.items.support.ImagePayloads.replacing;
import static com.teachdash.items.support.ImagePayloads.uploadAudio;
import static com.teachdash.items.support.ImagePayloads.uploadPng;
import static com.teachdash.items.support.ImagePayloads.withAlt;
import static com.teachdash.items.support.ImagePayloads.withCaption;
import static com.teachdash.items.support.ImagePayloads.withExtra;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;

import io.restassured.response.Response;

/** item-image R2. */
class ImagePayloadTest extends ItemApiTest {

	@Value("${teachdash.media.dir}")
	private String mediaDir;

	private Response add(Setup setup, Object payload) {
		return setup.client().post(setup.items(), body("image", payload));
	}

	private Response addRaw(Setup setup, String payloadJson) {
		return setup.client().post(setup.items(), rawBody("image", payloadJson));
	}

	private void assertCreated(Response response, Object sent) {
		response.then().statusCode(201).body("payload", equalTo(sent));
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
	}

	private static void assertSingleError(Response response, String field, String code) {
		expectValidation(response, error(field, code));
		response.then().body(not(containsString("rejectedValue")));
	}

	private long countLinks() {
		return countRows("item_media");
	}

	@Test
	@DisplayName("[item-image/R2-S1] A payload at every limit is accepted in both languages")
	void aPayloadAtEveryLimitIsAccepted() {
		// given teacher A with a part and an uploaded image F1
		var setup = teacherWithPart();
		UUID f1 = uploadPng(setup.client());

		// when teacher A adds items for F1 with the caption and alt at their limits in English, Russian and emoji
		var english = payload(f1, "a".repeat(1000), "a".repeat(300));
		var russian = payload(f1, "Я".repeat(1000), "я".repeat(300));
		var emoji = payload(f1, EMOJI.repeat(500), EMOJI.repeat(150));
		var responses = List.of(add(setup, english), add(setup, russian), add(setup, emoji));

		// then all three responses are 201 with the payload exactly as sent, and the stored payloads equal the sent ones
		assertCreated(responses.get(0), english);
		assertCreated(responses.get(1), russian);
		assertCreated(responses.get(2), emoji);
	}

	@Test
	@DisplayName("[item-image/R2-S2] A missing mediaId is required and a malformed or non-canonical one is an invalid format")
	void aMissingMediaIdIsRequiredAndABadOneIsInvalid() {
		// given teacher A with a part and an uploaded image F1
		var setup = teacherWithPart();
		UUID f1 = uploadPng(setup.client());
		String id = f1.toString();

		// when teacher A adds items with the caption "Ok" and the mediaId missing, null, "", "   " and "\n\t  "
		Map<String, Object> missing = new LinkedHashMap<>();
		missing.put("caption", "Ok");
		List<Response> required = new ArrayList<>();
		required.add(add(setup, missing));
		for (String value : new String[] { null, "", "   ", "\n\t  " }) {
			Map<String, Object> sent = new LinkedHashMap<>();
			sent.put("mediaId", value);
			sent.put("caption", "Ok");
			required.add(add(setup, sent));
		}
		// and with eight malformed or non-canonical mediaIds
		String[] bad = { "not-a-uuid", "12345", "1-1-1-1-1", id.toUpperCase(), id + " ", id.replace("-", ""),
				"{" + id + "}", id.substring(0, 10) + "g" + id.substring(11) };
		List<Response> invalid = new ArrayList<>();
		for (String value : bad) {
			Map<String, Object> sent = new LinkedHashMap<>();
			sent.put("mediaId", value);
			sent.put("caption", "Ok");
			invalid.add(add(setup, sent));
		}

		// then the first five responses are 400 REQUIRED only and the last eight are 400 INVALID_FORMAT only
		assertEquals(5, required.size());
		for (Response response : required) {
			assertSingleError(response, "payload.mediaId", "REQUIRED");
		}
		assertEquals(8, invalid.size());
		for (int i = 0; i < bad.length; i++) {
			assertSingleError(invalid.get(i), "payload.mediaId", "INVALID_FORMAT");
			// and no body contains the sent value
			assertAbsent(invalid.get(i), bad[i].strip());
		}
		// and the part has no item and no link
		assertEquals(0, countItems(setup.part()));
		assertEquals(0, countLinks());
	}

	@Test
	@DisplayName("[item-image/R2-S3] An unknown file, another teacher's file and the teacher's own audio file are one invalid format")
	void anUnknownForeignOrAudioFileIsOneInvalidFormat() {
		// given teacher A with a part, an image F1, an MP3 file A1 and teacher B's image G, and a random UUID of no file
		var setup = teacherWithPart();
		UUID f1 = uploadPng(setup.client());
		UUID audio = uploadAudio(setup.client());
		createTeacher("b@example.com", "teacher-pass-1");
		UUID g = uploadPng(loggedInAs("b@example.com"));
		UUID unknown = UUID.randomUUID();
		// and an existing image item for F1
		UUID existing = createItem(setup.teacher(), setup.part(), "image", json(payload(f1)), 1);
		jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
				.param("item", existing).param("media", f1).update();
		String path = item(setup.course(), setup.lesson(), setup.part(), existing);
		String before = readItem(existing).payload();

		// when teacher A adds items with the unknown UUID, G and A1, and then edits the existing item with each of the three
		List<UUID> ids = List.of(unknown, g, audio);
		List<Response> adds = new ArrayList<>();
		List<Response> edits = new ArrayList<>();
		for (UUID id : ids) {
			adds.add(add(setup, payload(id)));
		}
		for (UUID id : ids) {
			Map<String, Object> request = new HashMap<>();
			request.put("version", 1);
			request.put("payload", payload(id));
			edits.add(setup.client().patch(path, request));
		}

		// then all six responses are 400 with payload.mediaId INVALID_FORMAT only
		List<Response> all = new ArrayList<>(adds);
		all.addAll(edits);
		assertEquals(6, all.size());
		for (Response response : all) {
			assertSingleError(response, "payload.mediaId", "INVALID_FORMAT");
		}
		// and no body contains the sent id
		for (int i = 0; i < 6; i++) {
			all.get(i).then().body(not(containsString(ids.get(i % 3).toString())));
		}
		// and the responses for the unknown UUID and for G have the same body apart from instance
		assertEquals(withoutInstance(adds.get(0)), withoutInstance(adds.get(1)));
		assertEquals(withoutInstance(edits.get(0)), withoutInstance(edits.get(1)));
		// and the part has no new item, the edited item keeps its payload, version and link, and no row is for the three
		assertEquals(1, countItems(setup.part()));
		assertEquals(before, readItem(existing).payload());
		assertEquals(1, readItem(existing).version());
		assertEquals(1, countLinks());
		assertEquals(0, jdbc.sql("select count(*) from item_media where media_id in (:ids)")
				.param("ids", ids).query(Long.class).single());
	}

	@Test
	@DisplayName("[item-image/R2-S7] An image whose row exists but whose stored file is missing is an invalid format and nothing is saved")
	void anImageWithoutItsStoredFileIsInvalidFormat() throws IOException {
		// given teacher A with a part, an image item for F1 and an uploaded image F2 whose stored file is then deleted
		var setup = teacherWithPart();
		UUID f1 = uploadPng(setup.client());
		UUID f2 = uploadPng(setup.client());
		UUID existing = createItem(setup.teacher(), setup.part(), "image", json(payload(f1)), 1);
		jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
				.param("item", existing).param("media", f1).update();
		String key = jdbc.sql("select storage_key from media_files where id = :id")
				.param("id", f2).query(String.class).single();
		Files.delete(Path.of(mediaDir).resolve(key));
		String before = readItem(existing).payload();

		// when teacher A adds an item with F2 and edits the existing item with F2
		Response add = add(setup, payload(f2));
		Map<String, Object> request = new HashMap<>();
		request.put("version", 1);
		request.put("payload", payload(f2));
		Response edit = setup.client().patch(item(setup.course(), setup.lesson(), setup.part(), existing), request);

		// then both responses are 400 with payload.mediaId INVALID_FORMAT only
		assertSingleError(add, "payload.mediaId", "INVALID_FORMAT");
		assertSingleError(edit, "payload.mediaId", "INVALID_FORMAT");
		// and no body contains the sent id
		add.then().body(not(containsString(f2.toString())));
		edit.then().body(not(containsString(f2.toString())));
		// and nothing is saved
		assertEquals(1, countItems(setup.part()));
		assertEquals(before, readItem(existing).payload());
		assertEquals(1, readItem(existing).version());
		assertEquals(1, countLinks());
	}

	private static Map<String, Object> withoutInstance(Response response) {
		Map<String, Object> body = new HashMap<>(response.jsonPath().getMap("$"));
		body.remove("instance");
		return body;
	}

	@Test
	@DisplayName("[item-image/R2-S4] A present blank caption or alt is required, a longer one is too long")
	void aBlankCaptionOrAltIsRequiredAndALongOneIsTooLong() {
		// given teacher A with a part and an uploaded image F1
		var setup = teacherWithPart();
		UUID f1 = uploadPng(setup.client());

		// when teacher A adds items for F1 with the blank captions and alts, the over-long ones and a caption of a no-break space
		List<Response> responses = List.of(
				add(setup, withCaption(f1, "")),
				add(setup, withCaption(f1, "   ")),
				add(setup, withCaption(f1, " ".repeat(1001))),
				add(setup, withAlt(f1, "")),
				add(setup, withAlt(f1, " ".repeat(301))),
				add(setup, withCaption(f1, "Я".repeat(1001))),
				add(setup, withAlt(f1, "я".repeat(301))),
				add(setup, withCaption(f1, EMOJI.repeat(501))),
				add(setup, withCaption(f1, " ")));

		// then the first five responses are 400 REQUIRED: the caption three times, the alt twice
		for (int i = 0; i < 3; i++) {
			assertSingleError(responses.get(i), "payload.caption", "REQUIRED");
		}
		for (int i = 3; i < 5; i++) {
			assertSingleError(responses.get(i), "payload.alt", "REQUIRED");
		}
		// and the next three are 400 TOO_LONG for the caption, the alt and the caption
		assertSingleError(responses.get(5), "payload.caption", "TOO_LONG");
		assertSingleError(responses.get(6), "payload.alt", "TOO_LONG");
		assertSingleError(responses.get(7), "payload.caption", "TOO_LONG");
		// and the no-break space is 201 with the caption exactly as sent
		assertCreated(responses.get(8), withCaption(f1, " "));
		// and no body contains the sent text, and the part has exactly one item
		for (Response response : responses.subList(0, 8)) {
			response.then().body(not(containsString("ЯЯЯЯ"))).body(not(containsString("яяяя")))
					.body(not(containsString(EMOJI)));
		}
		assertEquals(1, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-image/R2-S5] A wrong JSON type is an invalid type and an unknown property is rejected")
	void aWrongJsonTypeIsInvalidAndAnUnknownPropertyIsRejected() {
		// given teacher A with a part and an uploaded image F1
		var setup = teacherWithPart();
		UUID f1 = uploadPng(setup.client());

		// when teacher A adds items with a valid payload changed so that mediaId is 5, mediaId is a list, caption is 5 and alt is a list
		var mediaIdNumber = add(setup, replacing(f1, "mediaId", 5));
		var mediaIdList = add(setup, replacing(f1, "mediaId", List.of(f1.toString())));
		var captionNumber = add(setup, replacing(f1, "caption", 5));
		var altList = add(setup, replacing(f1, "alt", List.of("Привет")));
		// and with a valid payload plus url, plus answer, and with {mediaId: "bad", caption: "", kind: "image"}
		var withUrl = add(setup, withExtra(f1, "url", "/api/media/x"));
		var withAnswer = add(setup, withExtra(f1, "answer", "x"));
		Map<String, Object> mixed = new LinkedHashMap<>();
		mixed.put("mediaId", "bad");
		mixed.put("caption", "");
		mixed.put("kind", "image");
		var unknownWithErrors = add(setup, mixed);

		// then the first four responses are 400 INVALID_TYPE for mediaId (twice), caption and alt
		assertSingleError(mediaIdNumber, "payload.mediaId", "INVALID_TYPE");
		assertSingleError(mediaIdList, "payload.mediaId", "INVALID_TYPE");
		assertSingleError(captionNumber, "payload.caption", "INVALID_TYPE");
		assertSingleError(altList, "payload.alt", "INVALID_TYPE");
		// and the last three are 400 UNKNOWN_FIELD on payload, with the property name not echoed and no other error
		for (Response response : List.of(withUrl, withAnswer, unknownWithErrors)) {
			assertSingleError(response, "payload", "UNKNOWN_FIELD");
		}
		withUrl.then().body(not(containsString("/api/media/x")));
		unknownWithErrors.then().body(not(containsString("kind")));
		// and no body contains "Привет", and the part has no item
		altList.then().body(not(containsString("Привет")));
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-image/R2-S6] Errors come one per field and sorted by field, and a NUL or lone surrogate is rejected")
	void errorsAreOnePerFieldSortedAndNulAndSurrogatesAreRejected() {
		// given teacher A with a part and an uploaded image F1
		var setup = teacherWithPart();
		UUID f1 = uploadPng(setup.client());

		// when teacher A adds items with the three invalid fields (a) and (b), a lone surrogate (c) and a NUL (d)
		var a = add(setup, payload("bad", "Я".repeat(1001), "  "));
		var b = add(setup, payload("   ", "  ", "z".repeat(301)));
		var c = addRaw(setup, "{\"mediaId\":\"" + f1 + "\",\"caption\":\"a\\ud800b\"}");
		var d = addRaw(setup, "{\"mediaId\":\"" + f1 + "\",\"alt\":\"a\\u0000\"}");

		// then (a) and (b) are 400 with one error per field sorted by field
		expectValidation(a, error("payload.alt", "REQUIRED"), error("payload.caption", "TOO_LONG"),
				error("payload.mediaId", "INVALID_FORMAT"));
		expectValidation(b, error("payload.alt", "TOO_LONG"), error("payload.caption", "REQUIRED"),
				error("payload.mediaId", "REQUIRED"));
		// and (c) and (d) are 400 with payload INVALID_FORMAT
		expectValidation(c, error("payload", "INVALID_FORMAT"));
		expectValidation(d, error("payload", "INVALID_FORMAT"));
		// and no body contains the rejected value, and the part has no item
		for (Response response : List.of(a, b, c, d)) {
			response.then().body(not(containsString("rejectedValue"))).body(not(containsString("ЯЯЯЯ")))
					.body(not(containsString("zzzz")));
		}
		assertEquals(0, countItems(setup.part()));
	}
}
