package com.teachdash.items.api;

import static com.teachdash.items.support.LabelPicturesPayloads.ALT_300;
import static com.teachdash.items.support.LabelPicturesPayloads.EMOJI;
import static com.teachdash.items.support.LabelPicturesPayloads.EMOJI_2;
import static com.teachdash.items.support.LabelPicturesPayloads.NO_BREAK_SPACE;
import static com.teachdash.items.support.LabelPicturesPayloads.json;
import static com.teachdash.items.support.LabelPicturesPayloads.numberedExtras;
import static com.teachdash.items.support.LabelPicturesPayloads.numberedPictures;
import static com.teachdash.items.support.LabelPicturesPayloads.payload;
import static com.teachdash.items.support.LabelPicturesPayloads.picture;
import static com.teachdash.items.support.LabelPicturesPayloads.pictures;
import static com.teachdash.items.support.LabelPicturesPayloads.uploadImages;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

/** item-label-pictures R2. */
class LabelPicturesPayloadTest extends ItemApiTest {

	private Response add(Setup setup, Object payload) {
		return setup.client().post(setup.items(), body("label-pictures", payload));
	}

	private Response addRaw(Setup setup, String payloadJson) {
		return setup.client().post(setup.items(), rawBody("label-pictures", payloadJson));
	}

	private void assertCreated(Response response, Object sent) {
		response.then().statusCode(201).body("payload", equalTo(sent));
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
	}

	private static void assertNoEcho(Response response, String... fragments) {
		response.then().body(not(containsString("rejectedValue")));
		for (String fragment : fragments) {
			response.then().body(not(containsString(fragment)));
		}
	}

	/** A raw picture JSON text. */
	private static String rawPicture(Object mediaId, String labelJson) {
		return "{\"mediaId\": \"" + mediaId + "\", \"label\": " + labelJson + "}";
	}

	/** A raw payload JSON text with the mode "pick", the given pictures and the given text added after them. */
	private static String rawPayload(String picturesJson, String rest) {
		return "{\"mode\": \"pick\", \"pictures\": " + picturesJson + rest + "}";
	}

	private static String twoPictures(UUID f1, UUID f2) {
		return "[" + rawPicture(f1, "\"a\"") + ", " + rawPicture(f2, "\"b\"") + "]";
	}

	@Test
	@DisplayName("[item-label-pictures/R2-S1] A payload at every limit is accepted in both languages")
	void aPayloadAtEveryLimitIsAccepted() {
		// given teacher A with a part and 12 uploaded images
		var setup = teacherWithPart();
		List<UUID> f = uploadImages(setup.client(), 12);

		// when teacher A adds the four items (a) to (d)
		var a = payload("type", pictures(picture(f.get(0), "a"), picture(f.get(1), "b")));
		var b = payload("pick", numberedPicturesWithAlt(f), numberedExtras(5));
		var c = payload("drag", pictures(
				picture(f.get(0), "Я".repeat(100), "я".repeat(300)),
				picture(f.get(1), "я".repeat(100), "я".repeat(300))), List.of("Ё".repeat(100)));
		var d = payload("pick", pictures(picture(f.get(0), EMOJI.repeat(50)), picture(f.get(1), "b")),
				List.of(EMOJI_2.repeat(50)));
		var responses = List.of(add(setup, a), add(setup, b), add(setup, c), add(setup, d));

		// then all four responses are 201 with the payload exactly as sent, and the stored payloads equal the sent ones
		assertCreated(responses.get(0), a);
		assertCreated(responses.get(1), b);
		assertCreated(responses.get(2), c);
		assertCreated(responses.get(3), d);
	}

	private static List<Object> numberedPicturesWithAlt(List<UUID> files) {
		List<Object> list = new ArrayList<>();
		for (int i = 0; i < files.size(); i++) {
			list.add(picture(files.get(i), "w" + (i + 1), ALT_300));
		}
		return list;
	}

	@Test
	@DisplayName("[item-label-pictures/R2-S2] A missing or null mode is required and any other value is an invalid format")
	void aMissingModeIsRequiredAndAnyOtherValueIsInvalid() {
		// given teacher A with a part and uploaded images F1 and F2
		var setup = teacherWithPart();
		List<UUID> f = uploadImages(setup.client(), 2);
		var pics = pictures(picture(f.get(0), "a"), picture(f.get(1), "b"));

		// when teacher A adds items with two valid pictures and the mode missing, null, and eight other values
		Map<String, Object> missing = new LinkedHashMap<>();
		missing.put("pictures", pics);
		List<Response> required = new ArrayList<>();
		required.add(add(setup, missing));
		required.add(add(setup, payload(null, pics)));
		String[] bad = { "", "  ", "Pick", "PICK", "type ", "choose", "dropdown", "тип" };
		List<Response> invalid = new ArrayList<>();
		for (String mode : bad) {
			invalid.add(add(setup, payload(mode, pics)));
		}

		// then the first two responses are 400 VALIDATION_FAILED with exactly payload.mode REQUIRED
		for (Response response : required) {
			expectValidation(response, error("payload.mode", "REQUIRED"));
		}
		// and the other eight are 400 with exactly payload.mode INVALID_FORMAT
		assertEquals(8, invalid.size());
		for (Response response : invalid) {
			expectValidation(response, error("payload.mode", "INVALID_FORMAT"));
		}
		// and no body contains the sent value; "" and "  " are skipped: they are substrings of any body
		for (int i = 2; i < bad.length; i++) {
			invalid.get(i).then().body(not(containsString(bad[i])));
		}
		// and the part has no item and no link
		assertEquals(0, countItems(setup.part()));
		assertEquals(0, countRows("item_media"));
	}

	@Test
	@DisplayName("[item-label-pictures/R2-S3] The number of pictures: missing, empty, one and too many, reported together with the picture errors")
	void theNumberOfPicturesIsChecked() {
		// given teacher A with a part and 13 uploaded images
		var setup = teacherWithPart();
		List<UUID> f = uploadImages(setup.client(), 13);
		var valid13 = numberedPictures(f);
		List<Object> emptyFirst = new ArrayList<>(valid13);
		emptyFirst.set(0, picture(f.get(0), ""));

		// when teacher A adds items with the mode "pick" and the eight picture lists
		Map<String, Object> missing = new LinkedHashMap<>();
		missing.put("mode", "pick");
		var missingResponse = add(setup, missing);
		var nullResponse = add(setup, payload("pick", null));
		var emptyResponse = add(setup, payload("pick", List.of()));
		var oneResponse = add(setup, payload("pick", pictures(picture(f.get(0), "a"))));
		var thirteenResponse = add(setup, payload("pick", valid13));
		var thirteenEmptyResponse = add(setup, payload("pick", emptyFirst));
		var singleEmptyResponse = add(setup, payload("pick", pictures(picture(f.get(0), ""))));
		var nullsResponse = add(setup, payload("pick", pictures(picture(f.get(0), "a"), null, null)));

		// then the first three are 400 with payload.pictures REQUIRED
		for (Response response : List.of(missingResponse, nullResponse, emptyResponse)) {
			expectValidation(response, error("payload.pictures", "REQUIRED"));
		}
		// and one valid picture is TOO_SHORT
		expectValidation(oneResponse, error("payload.pictures", "TOO_SHORT"));
		// and a single picture with the empty label is TOO_SHORT with the label REQUIRED
		expectValidation(singleEmptyResponse, error("payload.pictures", "TOO_SHORT"),
				error("payload.pictures[0].label", "REQUIRED"));
		// and 13 valid pictures are TOO_LONG
		expectValidation(thirteenResponse, error("payload.pictures", "TOO_LONG"));
		// and 13 pictures with the empty first label are TOO_LONG with the label REQUIRED
		expectValidation(thirteenEmptyResponse, error("payload.pictures", "TOO_LONG"),
				error("payload.pictures[0].label", "REQUIRED"));
		// and [valid, null, null] has the two null pictures REQUIRED
		expectValidation(nullsResponse, error("payload.pictures[1]", "REQUIRED"),
				error("payload.pictures[2]", "REQUIRED"));
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-label-pictures/R2-S4] A picture needs a canonical media id and a label, and an alt is optional but not blank")
	void aPictureNeedsAMediaIdAndALabel() {
		// given teacher A with a part and uploaded images F1 and F2
		var setup = teacherWithPart();
		List<UUID> f = uploadImages(setup.client(), 2);
		String id = f.get(1).toString();

		// when teacher A adds items with the pictures [{F1, "a"}, bad], each bad picture as a separate request
		Map<String, Object> noMediaId = new LinkedHashMap<>();
		noMediaId.put("label", "b");
		List<Map<String, Object>> bad = new ArrayList<>();
		bad.add(noMediaId);
		bad.add(picture(null, "b"));
		bad.add(picture("  ", "b"));
		bad.add(picture("not-a-uuid", "b"));
		bad.add(picture(id.toUpperCase(), "b"));
		bad.add(picture(id.replace("-", ""), "b"));
		Map<String, Object> noLabel = new LinkedHashMap<>();
		noLabel.put("mediaId", id);
		bad.add(noLabel);
		bad.add(picture(id, null));
		bad.add(picture(id, "\n\t"));
		bad.add(picture(id, "Я".repeat(101)));
		bad.add(picture(id, EMOJI.repeat(51)));
		bad.add(picture(id, "b", ""));
		bad.add(picture(id, "b", "   "));
		bad.add(picture(id, "b", "я".repeat(301)));
		List<Response> responses = new ArrayList<>();
		for (Map<String, Object> picture : bad) {
			responses.add(add(setup, payload("pick", pictures(picture(f.get(0), "a"), picture))));
		}
		var noBreakSpace = payload("pick", pictures(picture(f.get(0), "a"), picture(f.get(1), NO_BREAK_SPACE)));
		var noBreakSpaceResponse = add(setup, noBreakSpace);

		// then the responses are 400 with exactly the error of the scenario
		String[][] expected = {
				{ "mediaId", "REQUIRED" }, { "mediaId", "REQUIRED" }, { "mediaId", "REQUIRED" },
				{ "mediaId", "INVALID_FORMAT" }, { "mediaId", "INVALID_FORMAT" }, { "mediaId", "INVALID_FORMAT" },
				{ "label", "REQUIRED" }, { "label", "REQUIRED" }, { "label", "REQUIRED" },
				{ "label", "TOO_LONG" }, { "label", "TOO_LONG" },
				{ "alt", "REQUIRED" }, { "alt", "REQUIRED" }, { "alt", "TOO_LONG" } };
		assertEquals(expected.length, responses.size());
		for (int i = 0; i < expected.length; i++) {
			expectValidation(responses.get(i), error("payload.pictures[1]." + expected[i][0], expected[i][1]));
			// and no body contains a rejectedValue or the sent text
			assertNoEcho(responses.get(i), "яяяя", EMOJI.repeat(5), "not-a-uuid");
		}
		// and the no-break-space label is 201 with the label exactly as sent
		assertCreated(noBreakSpaceResponse, noBreakSpace);
		// and the part has exactly one item
		assertEquals(1, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-label-pictures/R2-S5] Extra labels: the count, the entries, and not in the type mode")
	void extraLabelsAreChecked() {
		// given teacher A with a part and uploaded images F1 and F2
		var setup = teacherWithPart();
		List<UUID> f = uploadImages(setup.client(), 2);
		var pics = pictures(picture(f.get(0), "a"), picture(f.get(1), "b"));

		// when teacher A adds items with two valid pictures and the ten mode and extra label combinations
		List<Response> rejected = List.of(
				add(setup, payload("pick", pics, numberedExtras(6))),
				add(setup, payload("drag", pics, Arrays.asList("ok", ""))),
				add(setup, payload("pick", pics, Arrays.asList("ok", null))),
				add(setup, payload("drag", pics, List.of("  "))),
				add(setup, payload("pick", pics, List.of("ok", "Я".repeat(101)))),
				add(setup, payload("drag", pics, List.of(EMOJI.repeat(51)))),
				add(setup, payload("type", pics, List.of("x"))),
				add(setup, payload("type", pics, numberedExtras(6))));
		var nullExtras = addRaw(setup, "{\"mode\": \"type\", \"pictures\": " + twoPictures(f.get(0), f.get(1))
				+ ", \"extraLabels\": null}");
		var emptyExtras = add(setup, payload("type", pics, List.of()));

		// then the responses are 400 with exactly the error of the scenario
		expectValidation(rejected.get(0), error("payload.extraLabels", "TOO_LONG"));
		expectValidation(rejected.get(1), error("payload.extraLabels[1]", "REQUIRED"));
		expectValidation(rejected.get(2), error("payload.extraLabels[1]", "REQUIRED"));
		expectValidation(rejected.get(3), error("payload.extraLabels[0]", "REQUIRED"));
		expectValidation(rejected.get(4), error("payload.extraLabels[1]", "TOO_LONG"));
		expectValidation(rejected.get(5), error("payload.extraLabels[0]", "TOO_LONG"));
		expectValidation(rejected.get(6), error("payload.extraLabels", "INVALID_FORMAT"));
		// and the limits come before the structure rules, so six extra labels in the type mode are TOO_LONG alone
		expectValidation(rejected.get(7), error("payload.extraLabels", "TOO_LONG"));
		// and the type mode with null extraLabels is 201 with no extraLabels stored
		nullExtras.then().statusCode(201);
		assertEquals(false, nullExtras.<Map<String, Object>>path("payload").containsKey("extraLabels"));
		assertEquals(false, readItem(UUID.fromString(nullExtras.path("id"))).payload().contains("extraLabels"));
		// and the type mode with an empty list is 201 with extraLabels an empty array
		emptyExtras.then().statusCode(201).body("payload.extraLabels", equalTo(List.of()));
		// and the part has the two created items only
		assertEquals(2, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-label-pictures/R2-S6] A repeated label, a repeated picture or an extra label equal to another label is rejected on the later one, and only an exact match counts")
	void repeatsAreRejectedOnTheLaterOneAndOnlyExactMatchesCount() {
		// given teacher A with a part and uploaded images F1, F2 and F3
		var setup = teacherWithPart();
		List<UUID> f = uploadImages(setup.client(), 3);
		UUID f1 = f.get(0);
		UUID f2 = f.get(1);
		UUID f3 = f.get(2);

		// when teacher A adds items with the mode "pick" and the cases (a) to (f)
		var a = add(setup, payload("pick", pictures(picture(f1, "cat"), picture(f2, "dog"), picture(f3, "cat"))));
		var b = add(setup, payload("pick", pictures(picture(f1, "cat"), picture(f2, "dog"), picture(f1, "bird"))));
		var c = add(setup, payload("pick", pictures(picture(f1, "cat"), picture(f1, "cat"))));
		var d = add(setup, payload("pick", pictures(picture(f1, "cat"), picture(f2, "dog")),
				List.of("fish", "dog", "fish", "cat")));
		var eSent = payload("pick", pictures(picture(f1, "Cat"), picture(f2, "cat"), picture(f3, " cat")),
				List.of("cat ", "CAT", "Ёлка", "елка"));
		var e = add(setup, eSent);
		var fResponse = add(setup, payload("pick", pictures(picture(f1, "a"), picture(f2, ""), picture(f3, "")),
				List.of("", "")));

		// then (a) is 400 with the third label INVALID_FORMAT
		expectValidation(a, error("payload.pictures[2].label", "INVALID_FORMAT"));
		// and (b) with the third media id INVALID_FORMAT
		expectValidation(b, error("payload.pictures[2].mediaId", "INVALID_FORMAT"));
		// and (c) with the second label and the second media id INVALID_FORMAT
		expectValidation(c, error("payload.pictures[1].label", "INVALID_FORMAT"),
				error("payload.pictures[1].mediaId", "INVALID_FORMAT"));
		// and (d) with the extra labels 1, 2 and 3 INVALID_FORMAT
		expectValidation(d, error("payload.extraLabels[1]", "INVALID_FORMAT"),
				error("payload.extraLabels[2]", "INVALID_FORMAT"), error("payload.extraLabels[3]", "INVALID_FORMAT"));
		// and (e) is 201 with the payload exactly as sent
		assertCreated(e, eSent);
		// and (f) is 400 with the four REQUIRED errors and no INVALID_FORMAT
		expectValidation(fResponse, error("payload.extraLabels[0]", "REQUIRED"),
				error("payload.extraLabels[1]", "REQUIRED"), error("payload.pictures[1].label", "REQUIRED"),
				error("payload.pictures[2].label", "REQUIRED"));
		// and the part has exactly one item
		assertEquals(1, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-label-pictures/R2-S7] A value of the wrong JSON type, an unknown property, a NUL or a lone surrogate is rejected")
	void aWrongJsonTypeAnUnknownPropertyANulOrALoneSurrogateIsRejected() {
		// given teacher A with a part and uploaded images F1 and F2
		var setup = teacherWithPart();
		List<UUID> f = uploadImages(setup.client(), 2);
		String pics = twoPictures(f.get(0), f.get(1));
		String secondPic = rawPicture(f.get(1), "\"b\"");

		// when teacher A adds items with a valid payload changed in each of the twelve ways
		List<Response> typeErrors = List.of(
				addRaw(setup, "{\"mode\": 5, \"pictures\": " + pics + "}"),
				addRaw(setup, "{\"mode\": \"pick\", \"pictures\": \"text\"}"),
				addRaw(setup, "{\"mode\": \"pick\", \"pictures\": {}}"),
				addRaw(setup, "{\"mode\": \"pick\", \"pictures\": [\"text\"]}"),
				addRaw(setup, rawPayload("[{\"mediaId\": 5, \"label\": \"a\"}, " + secondPic + "]", "")),
				addRaw(setup, rawPayload("[" + rawPicture(f.get(0), "[\"Привет\"]")
						+ ", " + secondPic + "]", "")),
				addRaw(setup, rawPayload("[{\"mediaId\": \"" + f.get(0) + "\", \"label\": \"a\", \"alt\": 5}, "
						+ secondPic + "]", "")),
				addRaw(setup, rawPayload(pics, ", \"extraLabels\": \"x\"")),
				addRaw(setup, rawPayload(pics, ", \"extraLabels\": [5]")));
		// and with an unknown property in the payload and in the first picture
		var unknownInPayload = addRaw(setup, rawPayload(pics, ", \"answer\": \"x\""));
		var unknownInPicture = addRaw(setup, rawPayload("[{\"mediaId\": \"" + f.get(0)
				+ "\", \"label\": \"a\", \"id\": \"p-7731\"}, " + secondPic + "]", ""));
		// and with a NUL in a label, a lone surrogate in an alt and a NUL in an extra label (JSON escapes)
		var nul = addRaw(setup, rawPayload("[" + rawPicture(f.get(0), "\"a\\u0000b\"") + ", " + secondPic + "]", ""));
		var surrogate = addRaw(setup, rawPayload("[{\"mediaId\": \"" + f.get(0)
				+ "\", \"label\": \"a\", \"alt\": \"a\\ud800b\"}, " + secondPic + "]", ""));
		var nulExtra = addRaw(setup, rawPayload(pics, ", \"extraLabels\": [\"c\\u0000\"]"));

		// then the type errors are 400 with exactly the error of the scenario
		String[] fields = { "payload.mode", "payload.pictures", "payload.pictures", "payload.pictures[0]",
				"payload.pictures[0].mediaId", "payload.pictures[0].label", "payload.pictures[0].alt",
				"payload.extraLabels", "payload.extraLabels[0]" };
		assertEquals(fields.length, typeErrors.size());
		for (int i = 0; i < fields.length; i++) {
			expectValidation(typeErrors.get(i), error(fields[i], "INVALID_TYPE"));
		}
		// and the two unknown properties are UNKNOWN_FIELD on payload, the name not echoed
		expectValidation(unknownInPayload, error("payload", "UNKNOWN_FIELD"));
		expectValidation(unknownInPicture, error("payload", "UNKNOWN_FIELD"));
		unknownInPayload.then().body(not(containsString("answer")));
		unknownInPicture.then().body(not(containsString("p-7731")));
		// and the three escape cases are INVALID_FORMAT on payload, with no nested path
		for (Response response : List.of(nul, surrogate, nulExtra)) {
			expectValidation(response, error("payload", "INVALID_FORMAT"));
		}
		// and no body contains "Привет" or the rejected value, and the part has no item
		typeErrors.get(5).then().body(not(containsString("Привет")));
		// (the "x" of the extraLabels type error and the number 5 are substrings of fixed text, so they are not checked)
		assertNoEcho(nul, "a\u0000b", "a\\u0000b", "u0000");
		assertNoEcho(surrogate, "a\ud800b", "ud800");
		assertNoEcho(nulExtra, "c\u0000", "c\\u0000", "u0000");
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-label-pictures/R2-S8] The limits come first, the structure rules after, errors are sorted by field with numeric indexes, and a type error comes alone")
	void limitsComeFirstErrorsAreSortedAndATypeErrorComesAlone() {
		// given teacher A with a part and 12 uploaded images
		var setup = teacherWithPart();
		List<UUID> f = uploadImages(setup.client(), 12);

		// when teacher A adds the five items (a) to (e)
		var a = add(setup, payload("drop", pictures(
				picture("bad", "a".repeat(101), "  "),
				picture(f.get(1), "")), Arrays.asList("", "x")));
		List<Object> eleven = new ArrayList<>(numberedPictures(f.subList(0, 11)));
		eleven.set(9, picture(f.get(9), ""));
		eleven.set(10, picture(f.get(10), ""));
		var b = add(setup, payload("type", eleven, List.of("x")));
		var c = add(setup, payload("pick", pictures(picture(f.get(0), "a"), picture(f.get(1), "a"),
				picture(f.get(2), "c")), List.of("c", "a")));
		Map<String, Object> numberLabel = picture(f.get(0), "x");
		numberLabel.put("label", 5);
		var d = add(setup, payload("drop", pictures(numberLabel, picture(f.get(1), "b"))));
		List<Object> twelve = new ArrayList<>(numberedPictures(f));
		twelve.set(2, picture(f.get(2), ""));
		twelve.set(10, picture(f.get(10), ""));
		var e = add(setup, payload("pick", twelve));

		// then (a) has the six errors sorted by field
		expectValidation(a,
				error("payload.extraLabels[0]", "REQUIRED"),
				error("payload.mode", "INVALID_FORMAT"),
				error("payload.pictures[0].alt", "REQUIRED"),
				error("payload.pictures[0].label", "TOO_LONG"),
				error("payload.pictures[0].mediaId", "INVALID_FORMAT"),
				error("payload.pictures[1].label", "REQUIRED"));
		// and (b) has only the two limit errors, the extra labels in the type mode are not reported
		expectValidation(b, error("payload.pictures[9].label", "REQUIRED"),
				error("payload.pictures[10].label", "REQUIRED"));
		// and (c) has the structure rules together once the limits pass
		expectValidation(c, error("payload.extraLabels[0]", "INVALID_FORMAT"),
				error("payload.extraLabels[1]", "INVALID_FORMAT"),
				error("payload.pictures[1].label", "INVALID_FORMAT"));
		// and (d) has the type error alone
		expectValidation(d, error("payload.pictures[0].label", "INVALID_TYPE"));
		// and (e) has index 2 before index 10
		expectValidation(e, error("payload.pictures[2].label", "REQUIRED"),
				error("payload.pictures[10].label", "REQUIRED"));
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}
}
