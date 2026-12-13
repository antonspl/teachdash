package com.teachdash.items.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.function.BiFunction;

import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;

import tools.jackson.databind.JsonNode;

/**
 * The body rules shared by the types whose answer is one element per unit (dropdown, test, true-false, numeric,
 * word-box, matching, reorder, sort, label-pictures). For sort the unit is a column, so its elements are lists of
 * placed words. For label-pictures the unit is a picture and the element is a label text.
 */
public final class ChoiceAnswerBody {

	private ChoiceAnswerBody() {
	}

	/**
	 * Validates {@code {answer: [...]}} against the unit count. A null element is an unanswered unit and is accepted;
	 * {@code elementError} returns the error code of a non-null element of the given unit, or null; elements past the
	 * unit count get only the count error. The errors never hold a
	 * sent value.
	 */
	public static AnswerValidation validate(JsonNode body, int units,
			BiFunction<Integer, JsonNode, String> elementError) {
		JsonNode answer = body == null || !body.isObject() ? null : body.get("answer");
		if (answer == null || answer.isNull()) {
			return new AnswerValidation(null, List.of(new FieldErrorDetail("answer", FieldErrorCodes.REQUIRED)));
		}
		if (!answer.isArray()) {
			return new AnswerValidation(null, List.of(new FieldErrorDetail("answer", FieldErrorCodes.INVALID_TYPE)));
		}
		List<FieldErrorDetail> errors = new ArrayList<>();
		if (answer.size() < units) {
			errors.add(new FieldErrorDetail("answer", FieldErrorCodes.TOO_SHORT));
		}
		else if (answer.size() > units) {
			errors.add(new FieldErrorDetail("answer", FieldErrorCodes.TOO_LONG));
		}
		for (int i = 0; i < Math.min(answer.size(), units); i++) {
			JsonNode element = answer.get(i);
			if (element.isNull()) {
				continue;
			}
			String code = elementError.apply(i, element);
			if (code != null) {
				errors.add(new FieldErrorDetail("answer[" + i + "]", code));
			}
		}
		return new AnswerValidation(answer, errors);
	}

	/** The element of a stored answer for a unit, or null when it is missing or null. */
	public static JsonNode element(JsonNode answer, int unit) {
		JsonNode element = answer == null ? null : answer.get(unit);
		return element == null || element.isNull() ? null : element;
	}

	/** An item is correct iff every unit is. */
	public static AnswerResult overall(List<AnswerResult> marks) {
		boolean allCorrect = marks.stream().allMatch(mark -> mark == AnswerResult.CORRECT);
		return allCorrect ? AnswerResult.CORRECT : AnswerResult.WRONG;
	}

	/** Whether the node is a JSON integer in {@code int} range. */
	public static boolean isInt(JsonNode node) {
		return node.isIntegralNumber() && node.canConvertToInt();
	}
}
