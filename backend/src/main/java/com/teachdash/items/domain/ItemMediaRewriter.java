package com.teachdash.items.domain;

import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Component;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** Replaces the media ids of a stored item payload through the media refs of its item type. */
@Component
public class ItemMediaRewriter {

	private final ItemTypeRegistry types;

	private final JsonMapper mapper;

	ItemMediaRewriter(ItemTypeRegistry types, JsonMapper mapper) {
		this.types = types;
		this.mapper = mapper;
	}

	/** The media ids a stored payload references, through the media refs of its item type. */
	public Set<UUID> mediaIds(String typeCode, JsonNode payload) {
		ItemType<?> type = types.find(typeCode)
				.orElseThrow(() -> new IllegalStateException("Unknown item type " + typeCode));
		return mediaIds(type, payload);
	}

	private <P> Set<UUID> mediaIds(ItemType<P> type, JsonNode payload) {
		Set<UUID> ids = new HashSet<>();
		for (MediaRef ref : type.mediaRefs(mapper.convertValue(payload, type.payloadClass()))) {
			ids.add(ref.id());
		}
		return ids;
	}

	/** A copy of the payload with every media id replaced; throws when an id has no entry in the map. */
	public JsonNode rewrite(String typeCode, JsonNode payload, Map<UUID, UUID> mediaIds) {
		ItemType<?> type = types.find(typeCode)
				.orElseThrow(() -> new IllegalStateException("Unknown item type " + typeCode));
		return rewrite(type, payload, mediaIds);
	}

	private <P> JsonNode rewrite(ItemType<P> type, JsonNode payload, Map<UUID, UUID> mediaIds) {
		P parsed = mapper.convertValue(payload, type.payloadClass());
		JsonNode result = payload.deepCopy();
		for (MediaRef ref : type.mediaRefs(parsed)) {
			UUID replacement = mediaIds.get(ref.id());
			if (replacement == null) {
				throw new IllegalStateException("A media file of an item has no copy");
			}
			set(result, ref.path(), replacement.toString());
		}
		return result;
	}

	/** Sets the string at a path such as "mediaId" or "pictures[0].mediaId". */
	private static void set(JsonNode root, String path, String value) {
		String[] segments = path.split("\\.");
		JsonNode node = root;
		for (int i = 0; i < segments.length - 1; i++) {
			node = child(node, segments[i]);
		}
		if (!(node instanceof ObjectNode object) || segments[segments.length - 1].contains("[")) {
			throw new IllegalStateException("Unsupported media path");
		}
		object.put(segments[segments.length - 1], value);
	}

	private static JsonNode child(JsonNode node, String segment) {
		int bracket = segment.indexOf('[');
		JsonNode child;
		if (bracket < 0) {
			child = node.get(segment);
		}
		else {
			JsonNode array = node.get(segment.substring(0, bracket));
			child = array == null ? null
					: array.get(Integer.parseInt(segment.substring(bracket + 1, segment.length() - 1)));
		}
		if (child == null) {
			throw new IllegalStateException("Media path not found in the payload");
		}
		return child;
	}
}
