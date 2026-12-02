package com.teachdash.items.domain.voice;

import java.util.ArrayList;
import java.util.List;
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
import tools.jackson.databind.node.JsonNodeFactory;

@Component
public class VoiceRecordingItemType implements ItemType<VoiceRecordingPayload> {

	private static final String MEDIA_ID = "mediaId";

	@Override
	public String code() {
		return "voice-recording";
	}

	@Override
	public Class<VoiceRecordingPayload> payloadClass() {
		return VoiceRecordingPayload.class;
	}

	@Override
	public Object studentView(VoiceRecordingPayload payload) {
		if (payload == null || payload.prompt() == null || payload.timeLimitSeconds() == null) {
			throw new IllegalStateException("Cannot build a student view for a corrupt voice-recording payload");
		}
		return new VoiceRecordingStudentView(payload.prompt(), payload.text(), payload.timeLimitSeconds());
	}

	@Override
	public boolean answerable() {
		return true;
	}

	@Override
	public AnswerValidation validateAnswer(VoiceRecordingPayload payload, JsonNode body, AnswerContext context) {
		JsonNode id = body == null || !body.isObject() ? null : body.get(MEDIA_ID);
		if (id == null || id.isNull()) {
			return invalid(FieldErrorCodes.REQUIRED);
		}
		if (!id.isString()) {
			return invalid(FieldErrorCodes.INVALID_TYPE);
		}
		UUID mediaId = CanonicalUuidValidator.parse(id.asString()).orElse(null);
		if (mediaId == null || !isFreeRecording(context, mediaId)) {
			return invalid(FieldErrorCodes.INVALID_FORMAT);
		}
		return new AnswerValidation(JsonNodeFactory.instance.objectNode().put(MEDIA_ID, mediaId.toString()), List.of());
	}

	@Override
	public AnswerResult check(VoiceRecordingPayload payload, JsonNode answer, AnswerContext context) {
		return AnswerResult.UNCHECKED;
	}

	@Override
	public boolean linksFiles() {
		return true;
	}

	@Override
	public List<UUID> answerMediaIds(JsonNode answer) {
		JsonNode id = answer == null || !answer.isObject() ? null : answer.get(MEDIA_ID);
		if (id == null || !id.isString()) {
			return List.of();
		}
		List<UUID> ids = new ArrayList<>();
		CanonicalUuidValidator.parse(id.asString()).ifPresent(ids::add);
		return ids;
	}

	private static boolean isFreeRecording(AnswerContext context, UUID mediaId) {
		return context.answerFiles()
				.isFreeAnswerFile(context.studentId(), context.itemId(), mediaId, MediaSniffer.AUDIO);
	}

	private static AnswerValidation invalid(String code) {
		return new AnswerValidation(null, List.of(new FieldErrorDetail(MEDIA_ID, code)));
	}
}
