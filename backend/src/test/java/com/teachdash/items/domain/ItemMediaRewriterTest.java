package com.teachdash.items.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.json.JsonTest;

import com.teachdash.items.domain.image.ImageItemType;
import com.teachdash.items.domain.labelpictures.LabelPicturesItemType;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The media rewrite of a copied payload: ids replaced through the media refs, and fail closed. */
@JsonTest
class ItemMediaRewriterTest {

	private static final UUID M1 = UUID.fromString("3f2b8c1e-5d4a-4e7b-9c0d-1a2b3c4d5e6f");

	private static final UUID M2 = UUID.fromString("0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");

	private static final UUID N1 = UUID.fromString("11111111-1111-4111-8111-111111111111");

	private static final UUID N2 = UUID.fromString("22222222-2222-4222-8222-222222222222");

	@Autowired
	private JsonMapper mapper;

	private ItemMediaRewriter rewriter() {
		return new ItemMediaRewriter(new ItemTypeRegistry(List.of(new ImageItemType(), new LabelPicturesItemType())),
				mapper);
	}

	@Test
	@DisplayName("The rewrite replaces the ids at mediaId and at pictures[i].mediaId and keeps the rest")
	void replacesTheIdsAtTheirPaths() {
		// given an image payload and a label-pictures payload, and a map with an entry for each id
		Map<UUID, UUID> map = Map.of(M1, N1, M2, N2);
		JsonNode image = mapper.readTree("{\"mediaId\":\"" + M1 + "\",\"caption\":\"A red bus\"}");
		JsonNode pictures = mapper.readTree("{\"mode\":\"pick\",\"pictures\":[{\"mediaId\":\"" + M1
				+ "\",\"label\":\"a\"},{\"mediaId\":\"" + M2 + "\",\"label\":\"b\"}]}");

		// when both are rewritten
		JsonNode rewrittenImage = rewriter().rewrite("image", image, map);
		JsonNode rewrittenPictures = rewriter().rewrite("label-pictures", pictures, map);

		// then the ids are the new ones, the other fields are kept and the originals are unchanged
		assertThat(rewrittenImage.get("mediaId").asString()).isEqualTo(N1.toString());
		assertThat(rewrittenImage.get("caption").asString()).isEqualTo("A red bus");
		assertThat(rewrittenPictures.get("pictures").get(0).get("mediaId").asString()).isEqualTo(N1.toString());
		assertThat(rewrittenPictures.get("pictures").get(1).get("mediaId").asString()).isEqualTo(N2.toString());
		assertThat(rewrittenPictures.get("pictures").get(1).get("label").asString()).isEqualTo("b");
		assertThat(image.get("mediaId").asString()).isEqualTo(M1.toString());
	}

	@Test
	@DisplayName("The rewrite throws for an id with no entry in the map instead of keeping it")
	void throwsForAnIdWithNoEntry() {
		// given a label-pictures payload whose second id is not in the map
		JsonNode pictures = mapper.readTree("{\"mode\":\"pick\",\"pictures\":[{\"mediaId\":\"" + M1
				+ "\",\"label\":\"a\"},{\"mediaId\":\"" + M2 + "\",\"label\":\"b\"}]}");

		// when / then it fails, and the message names no id
		assertThatThrownBy(() -> rewriter().rewrite("label-pictures", pictures, Map.of(M1, N1)))
				.isInstanceOf(IllegalStateException.class)
				.message().doesNotContain(M1.toString(), M2.toString());
		assertThatThrownBy(() -> rewriter().rewrite("image",
				mapper.readTree("{\"mediaId\":\"" + M2 + "\"}"), Map.of()))
				.isInstanceOf(IllegalStateException.class);
	}
}
