package com.teachdash.items.domain.numeric;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Component;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.items.domain.AnswerContext;
import com.teachdash.items.domain.AnswerResult;
import com.teachdash.items.domain.AnswerText;
import com.teachdash.items.domain.AnswerValidation;
import com.teachdash.items.domain.ChoiceAnswerBody;
import com.teachdash.items.domain.ItemType;

import tools.jackson.databind.JsonNode;

@Component
public class NumericItemType implements ItemType<NumericPayload> {

	private static final int MAX_ANSWER_LENGTH = 32;

	@Override
	public String code() {
		return "numeric";
	}

	@Override
	public Class<NumericPayload> payloadClass() {
		return NumericPayload.class;
	}

	@Override
	public Object studentView(NumericPayload payload) {
		if (payload == null) {
			throw new IllegalStateException("Cannot build a student view for a corrupt numeric payload");
		}
		if (payload.questions() == null) {
			throw corrupt("question list");
		}
		List<StudentQuestion> questions = payload.questions().stream()
				.map(this::studentQuestion)
				.toList();
		return new StudentView(questions);
	}

	@Override
	public boolean answerable() {
		return true;
	}

	@Override
	public boolean autoChecked() {
		return true;
	}

	@Override
	public AnswerValidation validateAnswer(NumericPayload payload, JsonNode body, AnswerContext context) {
		return ChoiceAnswerBody.validate(body, questions(payload).size(), (unit, element) -> elementError(element));
	}

	private static String elementError(JsonNode element) {
		if (!element.isString()) {
			return FieldErrorCodes.INVALID_TYPE;
		}
		String text = element.asString();
		if (text.length() > MAX_ANSWER_LENGTH) {
			return FieldErrorCodes.TOO_LONG;
		}
		String stripped = AnswerText.strip(text);
		return stripped.isEmpty() || isNumber(stripped) ? null : FieldErrorCodes.INVALID_FORMAT;
	}

	/** {@code -?[0-9]+([.,][0-9]+)?} on ASCII digits only. */
	private static boolean isNumber(String text) {
		int i = text.startsWith("-") ? 1 : 0;
		int integerDigits = skipDigits(text, i) - i;
		if (integerDigits == 0) {
			return false;
		}
		i += integerDigits;
		if (i == text.length()) {
			return true;
		}
		if (text.charAt(i) != '.' && text.charAt(i) != ',') {
			return false;
		}
		int end = skipDigits(text, i + 1);
		return end > i + 1 && end == text.length();
	}

	private static int skipDigits(String text, int from) {
		int i = from;
		while (i < text.length() && text.charAt(i) >= '0' && text.charAt(i) <= '9') {
			i++;
		}
		return i;
	}

	@Override
	public AnswerResult check(NumericPayload payload, JsonNode answer, AnswerContext context) {
		List<AnswerResult> marks = marks(payload, answer, context);
		return ChoiceAnswerBody.overall(marks);
	}

	@Override
	public List<AnswerResult> marks(NumericPayload payload, JsonNode answer, AnswerContext context) {
		List<NumericQuestion> questions = questions(payload);
		List<AnswerResult> marks = new ArrayList<>();
		for (int i = 0; i < questions.size(); i++) {
			marks.add(mark(questions.get(i), ChoiceAnswerBody.element(answer, i)));
		}
		return marks;
	}

	private AnswerResult mark(NumericQuestion question, JsonNode given) {
		if (given == null || !given.isString()) {
			return AnswerResult.WRONG;
		}
		String stripped = AnswerText.strip(given.asString());
		if (stripped.isEmpty()) {
			return AnswerResult.WRONG;
		}
		BigDecimal difference = decimal(stripped.replace(',', '.')).subtract(decimal(question.answer())).abs();
		return difference.compareTo(decimal(question.tolerance())) <= 0 ? AnswerResult.CORRECT : AnswerResult.WRONG;
	}

	@Override
	public List<List<String>> acceptedAnswers(NumericPayload payload, JsonNode answer) {
		return questions(payload).stream()
				.map(question -> List.of(accepted(question)))
				.toList();
	}

	private String accepted(NumericQuestion question) {
		if (decimal(question.tolerance()).signum() == 0) {
			return question.answer();
		}
		return question.answer() + " \u00b1 " + question.tolerance();
	}

	private BigDecimal decimal(String value) {
		if (value == null) {
			throw corrupt("number");
		}
		try {
			return new BigDecimal(value);
		}
		catch (NumberFormatException e) {
			throw corrupt("number");
		}
	}

	/** The questions of a stored payload; a payload that the validation would have refused is corrupt. */
	private List<NumericQuestion> questions(NumericPayload payload) {
		if (payload == null || payload.questions() == null || payload.questions().isEmpty()) {
			throw corrupt("question list");
		}
		for (NumericQuestion question : payload.questions()) {
			if (question == null) {
				throw corrupt("question");
			}
		}
		return payload.questions();
	}

	private StudentQuestion studentQuestion(NumericQuestion question) {
		if (question == null || question.text() == null) {
			throw corrupt("question");
		}
		return new StudentQuestion(question.text(), question.unit());
	}

	private IllegalStateException corrupt(String part) {
		return new IllegalStateException("Corrupt numeric payload: " + part);
	}

	/** Runs only when Bean Validation passed, so the list is non-empty and at most 25 long, and every non-null question has its text and numbers set; elements may still be null. */
	@Override
	public List<FieldErrorDetail> extraChecks(NumericPayload payload) {
		List<FieldErrorDetail> errors = new ArrayList<>();
		for (int i = 0; i < payload.questions().size(); i++) {
			NumericQuestion question = payload.questions().get(i);
			String path = "questions[" + i + "]";
			if (question == null) {
				errors.add(new FieldErrorDetail(path, FieldErrorCodes.REQUIRED));
			}
			else if (question.unit() != null) {
				checkUnit(question.unit(), path + ".unit", errors);
			}
		}
		return errors;
	}

	/** Blank is checked first, so a long blank unit is REQUIRED. */
	private void checkUnit(String unit, String path, List<FieldErrorDetail> errors) {
		if (unit.isBlank()) {
			errors.add(new FieldErrorDetail(path, FieldErrorCodes.REQUIRED));
		}
		else if (unit.length() > NumericQuestion.MAX_UNIT_LENGTH) {
			errors.add(new FieldErrorDetail(path, FieldErrorCodes.TOO_LONG));
		}
	}

	record StudentView(
			List<StudentQuestion> questions) {
	}

	@JsonPropertyOrder({ "text", "unit" })
	@JsonInclude(JsonInclude.Include.NON_NULL)
	record StudentQuestion(
			String text,
			String unit) {
	}
}
