package com.teachdash.items.api;

import static com.teachdash.items.support.AudioPayloads.EMOJI;
import static com.teachdash.items.support.AudioPayloads.payload;
import static com.teachdash.items.support.AudioPayloads.replacing;
import static com.teachdash.items.support.AudioPayloads.uploadMp3;
import static com.teachdash.items.support.AudioPayloads.withExtra;
import static com.teachdash.items.support.AudioPayloads.withScript;
import static com.teachdash.items.support.ImagePayloads.json;
import static com.teachdash.items.support.ImagePayloads.uploadPng;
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

/** item-audio R2. */
class AudioPayloadTest extends ItemApiTest {

	@Value("${teachdash.media.dir}")
	private String mediaDir;

	private Response add(Setup setup, Object payload) {
		return setup.client().post(setup.items(), body("audio", payload));
	}

	private Response addRaw(Setup setup, String payloadJson) {
		return setup.client().post(setup.items(), rawBody("audio", payloadJson));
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
	@DisplayName("[item-audio/R2-S1] A payload at every limit is accepted in both languages")
	void aPayloadAtEveryLimitIsAccepted() {
		// given teacher A with a part and an uploaded audio file A1
		var setup = teacherWithPart();
		UUID a1 = uploadMp3(setup.client());

		// when teacher A adds items for A1 with a script of 20000 "a", 20000 "я" and 10000 emoji
		var english = withScript(a1, "a".repeat(20000));
		var russian = withScript(a1, "я".repeat(20000));
		var emoji = withScript(a1, EMOJI.repeat(10000));
		var responses = List.of(add(setup, english), add(setup, russian), add(setup, emoji));

		// then all three responses are 201 with the payload exactly as sent, and the stored payloads equal the sent ones
		assertCreated(responses.get(0), english);
		assertCreated(responses.get(1), russian);
		assertCreated(responses.get(2), emoji);
	}

	@Test
	@DisplayName("[item-audio/R2-S2] A missing mediaId is required and a malformed or non-canonical one is an invalid format")
	void aMissingMediaIdIsRequiredAndABadOneIsInvalid() {
		// given teacher A with a part and an uploaded audio file A1
		var setup = teacherWithPart();
		UUID a1 = uploadMp3(setup.client());
		String id = a1.toString();

		// when teacher A adds items with the script "Ok" and the mediaId missing, null, "", "   " and "\n\t  "
		Map<String, Object> missing = new LinkedHashMap<>();
		missing.put("script", "Ok");
		List<Response> required = new ArrayList<>();
		required.add(add(setup, missing));
		for (String value : new String[] { null, "", "   ", "\n\t  " }) {
			Map<String, Object> sent = new LinkedHashMap<>();
			sent.put("mediaId", value);
			sent.put("script", "Ok");
			required.add(add(setup, sent));
		}
		// and with eight malformed or non-canonical mediaIds
		String[] bad = { "not-a-uuid", "12345", "1-1-1-1-1", id.toUpperCase(), id + " ", id.replace("-", ""),
				"{" + id + "}", id.substring(0, 10) + "g" + id.substring(11) };
		List<Response> invalid = new ArrayList<>();
		for (String value : bad) {
			Map<String, Object> sent = new LinkedHashMap<>();
			sent.put("mediaId", value);
			sent.put("script", "Ok");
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
			invalid.get(i).then().body(not(containsString(bad[i].strip())));
		}
		// and the part has no item and no link
		assertEquals(0, countItems(setup.part()));
		assertEquals(0, countLinks());
	}

	@Test
	@DisplayName("[item-audio/R2-S3] An unknown file, another teacher's file and the teacher's own image file are one invalid format")
	void anUnknownForeignOrImageFileIsOneInvalidFormat() {
		// given teacher A with a part, an audio file A1, a PNG file P1, teacher B's audio file G and a random UUID of no file
		var setup = teacherWithPart();
		UUID a1 = uploadMp3(setup.client());
		UUID png = uploadPng(setup.client());
		createTeacher("b@example.com", "teacher-pass-1");
		UUID g = uploadMp3(loggedInAs("b@example.com"));
		UUID unknown = UUID.randomUUID();
		// and an existing audio item for A1
		UUID existing = createItem(setup.teacher(), setup.part(), "audio", json(payload(a1)), 1);
		jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
				.param("item", existing).param("media", a1).update();
		String path = item(setup.course(), setup.lesson(), setup.part(), existing);
		String before = readItem(existing).payload();

		// when teacher A adds items with the unknown UUID, G and P1, and then edits the existing item with each of the three
		List<UUID> ids = List.of(unknown, g, png);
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

	private static Map<String, Object> withoutInstance(Response response) {
		Map<String, Object> body = new HashMap<>(response.jsonPath().getMap("$"));
		body.remove("instance");
		return body;
	}

	@Test
	@DisplayName("[item-audio/R2-S4] A present blank script is required, a longer one is too long")
	void aBlankScriptIsRequiredAndALongOneIsTooLong() {
		// given teacher A with a part and an uploaded audio file A1
		var setup = teacherWithPart();
		UUID a1 = uploadMp3(setup.client());

		// when teacher A adds items for A1 with the blank scripts, the over-long ones and a script of a no-break space
		List<Response> responses = List.of(
				add(setup, withScript(a1, "")),
				add(setup, withScript(a1, "   ")),
				add(setup, withScript(a1, " ".repeat(20001))),
				add(setup, withScript(a1, "я".repeat(20001))),
				add(setup, withScript(a1, EMOJI.repeat(10001))),
				add(setup, withScript(a1, "a".repeat(20001))),
				add(setup, withScript(a1, "\u00A0")));

		// then the first three responses are 400 REQUIRED
		for (int i = 0; i < 3; i++) {
			assertSingleError(responses.get(i), "payload.script", "REQUIRED");
		}
		// and the next three are 400 TOO_LONG
		for (int i = 3; i < 6; i++) {
			assertSingleError(responses.get(i), "payload.script", "TOO_LONG");
		}
		// and the no-break space is 201 with the script exactly as sent
		assertCreated(responses.get(6), withScript(a1, "\u00A0"));
		// and no body contains the sent text, and the part has exactly one item
		for (Response response : responses.subList(0, 6)) {
			response.then().body(not(containsString("яяяя"))).body(not(containsString("aaaa")))
					.body(not(containsString(EMOJI)));
		}
		assertEquals(1, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-audio/R2-S5] A wrong JSON type is rejected for every field and an unknown property is rejected")
	void aWrongJsonTypeIsInvalidAndAnUnknownPropertyIsRejected() {
		// given teacher A with a part and an uploaded audio file A1
		var setup = teacherWithPart();
		UUID a1 = uploadMp3(setup.client());

		// when teacher A adds items with a valid payload changed so that mediaId is 5 and script is a list
		var mediaIdNumber = add(setup, replacing(a1, "mediaId", 5));
		var scriptList = add(setup, replacing(a1, "script", List.of("Привет")));
		// and scriptHidden is "true", 1, "yes" and a list
		List<Response> hidden = List.of(
				add(setup, replacing(a1, "scriptHidden", "true")),
				add(setup, replacing(a1, "scriptHidden", 1)),
				add(setup, replacing(a1, "scriptHidden", "yes")),
				add(setup, replacing(a1, "scriptHidden", List.of("x"))));
		// and with a valid payload plus url, plus answer, and with {mediaId: "bad", script: "", kind: "audio"}
		var withUrl = add(setup, withExtra(a1, "url", "/api/media/x"));
		var withAnswer = add(setup, withExtra(a1, "answer", "x"));
		Map<String, Object> mixed = new LinkedHashMap<>();
		mixed.put("mediaId", "bad");
		mixed.put("script", "");
		mixed.put("kind", "audio");
		var unknownWithErrors = add(setup, mixed);

		// then the first two responses are 400 INVALID_TYPE for mediaId and script
		assertSingleError(mediaIdNumber, "payload.mediaId", "INVALID_TYPE");
		assertSingleError(scriptList, "payload.script", "INVALID_TYPE");
		// and the four scriptHidden responses are 400 INVALID_TYPE for scriptHidden
		for (Response response : hidden) {
			assertSingleError(response, "payload.scriptHidden", "INVALID_TYPE");
		}
		// and the last three are 400 UNKNOWN_FIELD on payload, with the property name not echoed and no other error
		for (Response response : List.of(withUrl, withAnswer, unknownWithErrors)) {
			assertSingleError(response, "payload", "UNKNOWN_FIELD");
		}
		withUrl.then().body(not(containsString("/api/media/x")));
		unknownWithErrors.then().body(not(containsString("kind")));
		// and no body contains "Привет", and the part has no item
		scriptList.then().body(not(containsString("Привет")));
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-audio/R2-S6] Constraint errors come one per field and sorted by field, a type error comes alone, and a NUL or lone surrogate is rejected")
	void errorsAreOnePerFieldSortedAndNulAndSurrogatesAreRejected() {
		// given teacher A with a part and an uploaded audio file A1
		var setup = teacherWithPart();
		UUID a1 = uploadMp3(setup.client());

		// when teacher A adds the payloads (a) to (e)
		var a = add(setup, payload("bad", "  ", null));
		var b = add(setup, payload("   ", "a".repeat(20001), null));
		var c = addRaw(setup, "{\"mediaId\":\"" + a1 + "\",\"script\":\"a\\ud800b\"}");
		var d = addRaw(setup, "{\"mediaId\":\"" + a1 + "\",\"script\":\"a\\u0000\"}");
		var e = addRaw(setup, "{\"mediaId\":\"bad\",\"script\":\"  \",\"scriptHidden\":\"x\"}");

		// then (a) and (b) are 400 with one error per field sorted by field
		expectValidation(a, error("payload.mediaId", "INVALID_FORMAT"), error("payload.script", "REQUIRED"));
		expectValidation(b, error("payload.mediaId", "REQUIRED"), error("payload.script", "TOO_LONG"));
		// and (c) and (d) are 400 with payload INVALID_FORMAT
		expectValidation(c, error("payload", "INVALID_FORMAT"));
		expectValidation(d, error("payload", "INVALID_FORMAT"));
		// and (e) is 400 with the type error alone
		expectValidation(e, error("payload.scriptHidden", "INVALID_TYPE"));
		// and no body contains the rejected value, and the part has no item
		for (Response response : List.of(a, b, c, d, e)) {
			response.then().body(not(containsString("rejectedValue"))).body(not(containsString("aaaa")));
		}
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-audio/R2-S7] An audio whose row exists but whose stored file is missing is an invalid format and nothing is saved")
	void anAudioWithoutItsStoredFileIsInvalidFormat() throws IOException {
		// given teacher A with a part, an audio item for A1 and an uploaded audio A2 whose stored file is then deleted
		var setup = teacherWithPart();
		UUID a1 = uploadMp3(setup.client());
		UUID a2 = uploadMp3(setup.client());
		UUID existing = createItem(setup.teacher(), setup.part(), "audio", json(payload(a1)), 1);
		jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
				.param("item", existing).param("media", a1).update();
		String key = jdbc.sql("select storage_key from media_files where id = :id")
				.param("id", a2).query(String.class).single();
		Files.delete(Path.of(mediaDir).resolve(key));
		String before = readItem(existing).payload();

		// when teacher A adds an item with A2 and edits the existing item with A2
		Response add = add(setup, payload(a2));
		Map<String, Object> request = new HashMap<>();
		request.put("version", 1);
		request.put("payload", payload(a2));
		Response edit = setup.client().patch(item(setup.course(), setup.lesson(), setup.part(), existing), request);

		// then both responses are 400 with payload.mediaId INVALID_FORMAT only
		assertSingleError(add, "payload.mediaId", "INVALID_FORMAT");
		assertSingleError(edit, "payload.mediaId", "INVALID_FORMAT");
		// and no body contains the sent id
		add.then().body(not(containsString(a2.toString())));
		edit.then().body(not(containsString(a2.toString())));
		// and nothing is saved
		assertEquals(1, countItems(setup.part()));
		assertEquals(before, readItem(existing).payload());
		assertEquals(1, readItem(existing).version());
		assertEquals(1, countLinks());
		assertEquals(a1, jdbc.sql("select media_id from item_media where item_id = :item")
				.param("item", existing).query(UUID.class).single());
		assertEquals(0, jdbc.sql("select count(*) from item_media where media_id = :id")
				.param("id", a2).query(Long.class).single());
	}
}
