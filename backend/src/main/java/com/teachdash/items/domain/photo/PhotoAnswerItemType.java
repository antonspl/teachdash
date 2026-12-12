package com.teachdash.items.domain.photo;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.common.validation.CanonicalUuidValidator;
import com.teachdash.items.domain.AnswerContext;
import com.teachdash.items.domain.AnswerResult;
import com.teachdash.items.domain.AnswerValidation;
import com.teachdash.items.domain.ItemType;
import com.teachdash.media.domain.MediaSniffer;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.JsonNodeFactory;
import tools.jackson.databind.node.ObjectNode;

@Component
public class PhotoAnswerItemType implements ItemType<PhotoAnswerPayload> {

	private static final String MEDIA_IDS = "mediaIds";

	@Override
	public String code() {
		return "photo-answer";
	}

	@Override
	public Class<PhotoAnswerPayload> payloadClass() {
		return PhotoAnswerPayload.class;
	}

	@Override
	public Object studentView(PhotoAnswerPayload payload) {
		requireValid(payload);
		return new PhotoAnswerStudentView(payload.prompt(), payload.maxPhotos());
	}

	@Override
	public boolean answerable() {
		return true;
	}

	@Override
	public AnswerValidation validateAnswer(PhotoAnswerPayload payload, JsonNode body, AnswerContext context) {
		requireValid(payload);
		JsonNode ids = body == null || !body.isObject() ? null : body.get(MEDIA_IDS);
		if (ids == null || ids.isNull()) {
			return invalid(MEDIA_IDS, FieldErrorCodes.REQUIRED);
		}
		if (!ids.isArray()) {
			return invalid(MEDIA_IDS, FieldErrorCodes.INVALID_TYPE);
		}
		if (ids.isEmpty()) {
			return invalid(MEDIA_IDS, FieldErrorCodes.TOO_SHORT);
		}
		if (ids.size() > payload.maxPhotos()) {
			return invalid(MEDIA_IDS, FieldErrorCodes.TOO_LONG);
		}
		List<FieldErrorDetail> errors = new ArrayList<>();
		List<UUID> accepted = new ArrayList<>();
		Set<String> seen = new HashSet<>();
		for (int i = 0; i < ids.size(); i++) {
			JsonNode entry = ids.get(i);
			UUID mediaId = firstUse(entry, seen);
			if (mediaId != null && isFreePhoto(context, mediaId)) {
				accepted.add(mediaId);
			}
			else {
				errors.add(new FieldErrorDetail(MEDIA_IDS + "[" + i + "]", FieldErrorCodes.INVALID_FORMAT));
			}
		}
		if (!errors.isEmpty()) {
			return new AnswerValidation(null, errors);
		}
		ObjectNode value = JsonNodeFactory.instance.objectNode();
		ArrayNode array = value.putArray(MEDIA_IDS);
		accepted.forEach(id -> array.add(id.toString()));
		return new AnswerValidation(value, List.of());
	}

	@Override
	public AnswerResult check(PhotoAnswerPayload payload, JsonNode answer, AnswerContext context) {
		return AnswerResult.UNCHECKED;
	}

	@Override
	public boolean linksFiles() {
		return true;
	}

	@Override
	public List<UUID> answerMediaIds(JsonNode answer) {
		JsonNode ids = answer == null || !answer.isObject() ? null : answer.get(MEDIA_IDS);
		List<UUID> result = new ArrayList<>();
		if (ids != null && ids.isArray()) {
			for (JsonNode id : ids) {
				if (id.isString()) {
					CanonicalUuidValidator.parse(id.asString()).ifPresent(result::add);
				}
			}
		}
		return result;
	}

	private static void requireValid(PhotoAnswerPayload payload) {
		if (payload == null || payload.prompt() == null || payload.maxPhotos() == null) {
			throw new IllegalStateException("Cannot use a corrupt photo-answer payload");
		}
	}

	/** The canonical id of a string entry that is not a repeat of an earlier entry, else null. */
	private static UUID firstUse(JsonNode entry, Set<String> seen) {
		if (!entry.isString()) {
			return null;
		}
		String text = entry.asString();
		if (!seen.add(text)) {
			return null;
		}
		return CanonicalUuidValidator.parse(text).orElse(null);
	}

	private static boolean isFreePhoto(AnswerContext context, UUID mediaId) {
		return context.answerFiles().isFreeAnswerFile(context.studentId(), context.itemId(), mediaId,
				MediaSniffer.IMAGE);
	}

	private static AnswerValidation invalid(String field, String code) {
		return new AnswerValidation(null, List.of(new FieldErrorDetail(field, code)));
	}
}
