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

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.JsonNodeFactory;
import tools.jackson.databind.node.ObjectNode;

@Component
public class PhotoAnswerItemType implements ItemType<PhotoAnswerPayload> {

	private static final String MEDIA_IDS = "mediaIds";

	private static final String IMAGE = "image";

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
		if (payload == null || payload.prompt() == null || payload.maxPhotos() == null) {
			throw new IllegalStateException("Cannot build a student view for a corrupt photo-answer payload");
		}
		return new PhotoAnswerStudentView(payload.prompt(), payload.maxPhotos());
	}

	@Override
	public boolean answerable() {
		return true;
	}

	@Override
	public AnswerValidation validateAnswer(PhotoAnswerPayload payload, JsonNode body, AnswerContext context) {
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
			String text = entry.isString() ? entry.asString() : null;
			boolean repeat = text != null && !seen.add(text);
			UUID mediaId = text == null || repeat ? null : CanonicalUuidValidator.parse(text).orElse(null);
			if (mediaId == null || !context.answerFiles().isFreeAnswerFile(context.studentId(), context.itemId(), mediaId, IMAGE)) {
				errors.add(new FieldErrorDetail(MEDIA_IDS + "[" + i + "]", FieldErrorCodes.INVALID_FORMAT));
			}
			else {
				accepted.add(mediaId);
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

	private static AnswerValidation invalid(String field, String code) {
		return new AnswerValidation(null, List.of(new FieldErrorDetail(field, code)));
	}
}
