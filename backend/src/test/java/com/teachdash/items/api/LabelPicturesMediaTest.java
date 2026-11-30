package com.teachdash.items.api;

import static com.teachdash.items.support.LabelPicturesPayloads.json;
import static com.teachdash.items.support.LabelPicturesPayloads.payload;
import static com.teachdash.items.support.LabelPicturesPayloads.picture;
import static com.teachdash.items.support.LabelPicturesPayloads.pictures;
import static com.teachdash.items.support.LabelPicturesPayloads.replacing;
import static com.teachdash.items.support.LabelPicturesPayloads.uploadImage;
import static com.teachdash.items.support.LabelPicturesPayloads.uploadImages;
import static com.teachdash.items.support.LabelPicturesPayloads.valid;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.items.support.ImagePayloads;

import io.restassured.response.Response;

/** item-label-pictures R3. */
class LabelPicturesMediaTest extends ItemApiTest {

	private Response add(Setup setup, Object payload) {
		return setup.client().post(setup.items(), body("label-pictures", payload));
	}

	private static Map<String, Object> edit(Object version, Object payload) {
		Map<String, Object> request = new HashMap<>();
		request.put("version", version);
		request.put("payload", payload);
		return request;
	}

	private static Map<String, Object> withoutInstanceAndField(Response response) {
		Map<String, Object> body = new HashMap<>(response.jsonPath().getMap("$"));
		body.remove("instance");
		List<Map<String, Object>> errors = new ArrayList<>();
		for (Map<String, Object> error : response.<List<Map<String, Object>>>path("errors")) {
			Map<String, Object> withoutField = new HashMap<>(error);
			withoutField.remove("field");
			errors.add(withoutField);
		}
		body.put("errors", errors);
		return body;
	}

	@Test
	@DisplayName("[item-label-pictures/R3-S1] An unknown file, another teacher's file and the teacher's own audio file are each reported at their picture, and no value leaks")
	void eachFailingFileIsReportedAtItsPicture() {
		// given teacher A with a part, images F1 and F2, an MP3 file A1 (own, but audio), an image G of teacher B and a random UUID U
		var setup = teacherWithPart();
		List<UUID> own = uploadImages(setup.client(), 10);
		UUID f1 = own.get(0);
		UUID f2 = own.get(1);
		UUID a1 = ImagePayloads.uploadAudio(setup.client());
		createTeacher("b@example.com", "teacher-pass-1");
		UUID g = uploadImage(loggedInAs("b@example.com"));
		UUID u = UUID.randomUUID();
		List<Object> twelve = new ArrayList<>();
		for (int i = 0; i < 12; i++) {
			UUID file = i == 2 ? g : i == 10 ? u : own.get(i < 10 ? i : 2);
			twelve.add(picture(file, "w" + (i + 1)));
		}

		// when teacher A adds items with the mode "pick" and the pictures (a) to (f)
		var a = add(setup, payload("pick", pictures(picture(f1, "a"), picture(u, "b"))));
		var b = add(setup, payload("pick", pictures(picture(g, "a"), picture(f1, "b"))));
		var c = add(setup, payload("pick", pictures(picture(f1, "a"), picture(a1, "b"))));
		var d = add(setup, payload("pick", pictures(picture(u, "a"), picture(f1, "b"), picture(g, "c"),
				picture(a1, "d"), picture(f2, "e"))));
		var e = add(setup, payload("pick", pictures(picture(f1, "a"), picture(f2, ""), picture(g, "c"))));
		var fResponse = add(setup, payload("pick", twelve));

		// then (a) and (c) are 400 with exactly picture 1 INVALID_FORMAT
		expectValidation(a, error("payload.pictures[1].mediaId", "INVALID_FORMAT"));
		expectValidation(c, error("payload.pictures[1].mediaId", "INVALID_FORMAT"));
		// and (b) with exactly picture 0
		expectValidation(b, error("payload.pictures[0].mediaId", "INVALID_FORMAT"));
		// and (d) with the pictures 0, 2 and 3
		expectValidation(d, error("payload.pictures[0].mediaId", "INVALID_FORMAT"),
				error("payload.pictures[2].mediaId", "INVALID_FORMAT"),
				error("payload.pictures[3].mediaId", "INVALID_FORMAT"));
		// and (e) with the label REQUIRED alone, because the file check comes after the payload rules
		expectValidation(e, error("payload.pictures[1].label", "REQUIRED"));
		// and (f) with index 2 before index 10
		expectValidation(fResponse, error("payload.pictures[2].mediaId", "INVALID_FORMAT"),
				error("payload.pictures[10].mediaId", "INVALID_FORMAT"));
		// and the bodies of (a) and (b) are the same apart from the path and instance
		assertEquals(withoutInstanceAndField(a), withoutInstanceAndField(b));
		// and no body contains the sent ids
		for (Response response : List.of(a, b, c, d, e, fResponse)) {
			for (UUID id : List.of(g, u, a1)) {
				response.then().body(not(containsString(id.toString())));
			}
		}
		// and the part has no item and item_media has no row for these files
		assertEquals(0, countItems(setup.part()));
		assertEquals(0, countRows("item_media"));
	}

	@Test
	@DisplayName("[item-label-pictures/R3-S2] A failed edit changes neither the payload nor the links, the payload rules come before the version and the version before the files")
	void aFailedEditChangesNothing() {
		// given teacher A with an item for F1 and F2 with version 1, a third image F3 and an image G of teacher B
		var setup = teacherWithPart();
		List<UUID> f = uploadImages(setup.client(), 3);
		createTeacher("b@example.com", "teacher-pass-1");
		UUID g = uploadImage(loggedInAs("b@example.com"));
		var original = payload("pick", pictures(picture(f.get(0), "one"), picture(f.get(1), "two")), List.of("x"));
		UUID item = createItem(setup.teacher(), setup.part(), "label-pictures", json(original), 1);
		for (UUID file : f.subList(0, 2)) {
			jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
					.param("item", item).param("media", file).update();
		}
		String path = item(setup.course(), setup.lesson(), setup.part(), item);

		// when teacher A edits it as separate requests
		var foreign = setup.client().patch(path,
				edit(1, payload("pick", pictures(picture(f.get(2), "a"), picture(g, "b")))));
		var unknown = setup.client().patch(path, edit(1, replacing(f.get(2), f.get(0), "answer", "x")));
		var staleUnknown = setup.client().patch(path, edit(7, replacing(f.get(2), f.get(0), "answer", "x")));
		var stale = setup.client().patch(path, edit(7, valid(f.get(2), f.get(0))));
		var staleForeign = setup.client().patch(path, edit(7, valid(g, f.get(0))));

		// then each response is asserted on its own, and after each the item and its links are unchanged
		expectValidation(foreign, error("payload.pictures[1].mediaId", "INVALID_FORMAT"));
		assertUnchanged(item, original, f);
		expectValidation(unknown, error("payload", "UNKNOWN_FIELD"));
		assertUnchanged(item, original, f);
		expectValidation(staleUnknown, error("payload", "UNKNOWN_FIELD"));
		assertUnchanged(item, original, f);
		stale.then().statusCode(409).body("code", equalTo("VERSION_CONFLICT"));
		assertUnchanged(item, original, f);
		staleForeign.then().statusCode(409).body("code", equalTo("VERSION_CONFLICT"));
		assertUnchanged(item, original, f);
	}

	private void assertUnchanged(UUID item, Map<String, Object> payload, List<UUID> files) {
		assertStoredPayload(item, json(payload));
		assertEquals(1, readItem(item).version());
		List<UUID> linked = jdbc.sql("select media_id from item_media where item_id = :item order by media_id")
				.param("item", item).query(UUID.class).list();
		assertEquals(files.subList(0, 2).stream().sorted(Comparator.comparing(UUID::toString)).toList(), linked);
		assertEquals(2, countRows("item_media"));
	}
}
