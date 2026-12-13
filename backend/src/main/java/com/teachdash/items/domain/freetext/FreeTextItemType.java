package com.teachdash.items.domain.freetext;

import java.util.List;

import org.springframework.stereotype.Component;

import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.items.domain.AnswerContext;
import com.teachdash.items.domain.AnswerResult;
import com.teachdash.items.domain.AnswerText;
import com.teachdash.items.domain.AnswerValidation;
import com.teachdash.items.domain.ItemType;

import tools.jackson.databind.JsonNode;

@Component
public class FreeTextItemType implements ItemType<FreeTextPayload> {

	private static final int DEFAULT_MAX_LENGTH = 10000;

	@Override
	public String code() {
		return "free-text";
	}

	@Override
	public Class<FreeTextPayload> payloadClass() {
		return FreeTextPayload.class;
	}

	@Override
	public Object studentView(FreeTextPayload payload) {
		if (payload == null || payload.prompt() == null) {
			throw new IllegalStateException("Cannot build a student view for a corrupt free-text payload");
		}
		return new FreeTextStudentView(payload.prompt(), payload.minLength(), payload.maxLength());
	}

	@Override
	public List<FieldErrorDetail> extraChecks(FreeTextPayload payload) {
		Integer min = payload.minLength();
		Integer max = payload.maxLength();
		if (min != null && max != null && min > max) {
			return List.of(new FieldErrorDetail("maxLength", FieldErrorCodes.INVALID_FORMAT));
		}
		return List.of();
	}

	@Override
	public boolean answerable() {
		return true;
	}

	@Override
	public AnswerValidation validateAnswer(FreeTextPayload payload, JsonNode body, AnswerContext context) {
		JsonNode answer = body == null || !body.isObject() ? null : body.get("answer");
		if (answer == null || answer.isNull()) {
			return failure(FieldErrorCodes.REQUIRED);
		}
		if (!answer.isString()) {
			return failure(FieldErrorCodes.INVALID_TYPE);
		}
		String text = answer.asString();
		if (AnswerText.isBlank(text)) {
			return failure(FieldErrorCodes.REQUIRED);
		}
		String code = textError(payload, text);
		return new AnswerValidation(answer, code == null ? List.of() : List.of(new FieldErrorDetail("answer", code)));
	}

	private static String textError(FreeTextPayload payload, String text) {
		int max = payload.maxLength() == null ? DEFAULT_MAX_LENGTH : payload.maxLength();
		if (text.length() > max) {
			return FieldErrorCodes.TOO_LONG;
		}
		if (payload.minLength() != null && text.length() < payload.minLength()) {
			return FieldErrorCodes.TOO_SHORT;
		}
		return AnswerText.hasForbiddenCharacter(text) ? FieldErrorCodes.INVALID_FORMAT : null;
	}

	private static AnswerValidation failure(String code) {
		return new AnswerValidation(null, List.of(new FieldErrorDetail("answer", code)));
	}

	@Override
	public AnswerResult check(FreeTextPayload payload, JsonNode answer, AnswerContext context) {
		return AnswerResult.UNCHECKED;
	}
}
