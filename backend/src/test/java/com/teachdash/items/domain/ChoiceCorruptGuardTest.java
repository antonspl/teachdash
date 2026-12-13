package com.teachdash.items.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.items.domain.choice.TestItemType;
import com.teachdash.items.domain.choice.TestOption;
import com.teachdash.items.domain.choice.TestPayload;
import com.teachdash.items.domain.choice.TestQuestion;
import com.teachdash.items.domain.dropdown.DropdownItemType;
import com.teachdash.items.domain.dropdown.DropdownPayload;
import com.teachdash.items.domain.dropdown.DropdownSegment;
import com.teachdash.items.domain.truefalse.TrueFalseItemType;
import com.teachdash.items.domain.truefalse.TrueFalsePayload;
import com.teachdash.items.domain.truefalse.TrueFalseStatement;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Design decision 7: marks and projections of the choice types throw without a stored value on a corrupt snapshot. */
class ChoiceCorruptGuardTest {

	private static final JsonMapper MAPPER = JsonMapper.builder().build();

	private static final String SECRET = "secretvalue";

	private static final AnswerContext CONTEXT = new AnswerContext(null, null, null, null, null);

	private static JsonNode json(String text) {
		return MAPPER.readTree(text);
	}

	private static void assertGuard(Runnable call) {
		assertThatThrownBy(call::run)
				.isInstanceOf(IllegalStateException.class)
				.satisfies(e -> assertThat(String.valueOf(e.getMessage())).doesNotContain(SECRET));
	}

	@Test
	@DisplayName("A corrupt stored dropdown payload, or an answer of the wrong length, makes marks and acceptedAnswers throw without a stored value")
	void aCorruptDropdownSnapshotThrowsWithoutAStoredValue() {
		// given the dropdown type, a valid one-gap payload and corrupt payloads that hold the secret value
		DropdownItemType type = new DropdownItemType();
		DropdownPayload valid = new DropdownPayload(List.of(
				new DropdownSegment("text", SECRET, null, null),
				new DropdownSegment("gap", null, List.of("a", SECRET), 1)));
		List<DropdownPayload> corrupt = List.of(
				new DropdownPayload(null),
				new DropdownPayload(List.of()),
				new DropdownPayload(Arrays.asList((DropdownSegment) null)),
				new DropdownPayload(List.of(new DropdownSegment("mystery", SECRET, null, null))),
				new DropdownPayload(List.of(new DropdownSegment("gap", null, null, 0))),
				new DropdownPayload(List.of(new DropdownSegment("gap", null, List.of(SECRET), 0))),
				new DropdownPayload(List.of(new DropdownSegment("gap", null, List.of("a", SECRET), 2))),
				new DropdownPayload(List.of(new DropdownSegment("gap", null, List.of("a", SECRET), null))),
				new DropdownPayload(List.of(new DropdownSegment("text", null, null, null))));
		JsonNode answer = json("[1]");

		// when marks and acceptedAnswers are read from each corrupt payload, and marks from the valid payload with two units
		// then each call throws IllegalStateException and the message does not hold a stored value
		for (DropdownPayload payload : corrupt) {
			assertGuard(() -> type.marks(payload, answer, CONTEXT));
			assertGuard(() -> type.acceptedAnswers(payload, answer));
		}
		assertGuard(() -> type.marks(valid, json("[1, 0]"), CONTEXT));
	}

	@Test
	@DisplayName("A corrupt stored test payload, or an answer of the wrong length, makes marks and acceptedAnswers throw without a stored value")
	void aCorruptTestSnapshotThrowsWithoutAStoredValue() {
		// given the test type, a valid one-question payload and corrupt payloads that hold the secret value
		TestItemType type = new TestItemType();
		TestPayload valid = new TestPayload(List.of(question(option(SECRET, true), option("b", false))));
		List<TestPayload> corrupt = List.of(
				new TestPayload(null),
				new TestPayload(List.of()),
				new TestPayload(Arrays.asList((TestQuestion) null)),
				new TestPayload(List.of(question(option(SECRET, null), option("b", false)))),
				new TestPayload(List.of(new TestQuestion(SECRET, false, null))));
		JsonNode answer = json("[[0]]");

		// when marks and acceptedAnswers are read from each corrupt payload, and marks from the valid payload with two units
		// then each call throws IllegalStateException and the message does not hold a stored value
		for (TestPayload payload : corrupt) {
			assertGuard(() -> type.marks(payload, answer, CONTEXT));
			assertGuard(() -> type.acceptedAnswers(payload, answer));
		}
		assertGuard(() -> type.marks(valid, json("[[0], [0]]"), CONTEXT));
	}

	@Test
	@DisplayName("A corrupt stored true-false payload, or an answer of the wrong length, makes marks and acceptedAnswers throw without a stored value")
	void aCorruptTrueFalseSnapshotThrowsWithoutAStoredValue() {
		// given the true-false type, a valid one-statement payload and corrupt payloads that hold the secret value
		TrueFalseItemType type = new TrueFalseItemType();
		TrueFalsePayload valid = new TrueFalsePayload(false, List.of(new TrueFalseStatement(SECRET, "true")));
		List<TrueFalsePayload> corrupt = List.of(
				new TrueFalsePayload(false, null),
				new TrueFalsePayload(false, List.of()),
				new TrueFalsePayload(false, Arrays.asList((TrueFalseStatement) null)),
				new TrueFalsePayload(false, List.of(new TrueFalseStatement(null, "true"))),
				new TrueFalsePayload(false, List.of(new TrueFalseStatement(SECRET, null))),
				new TrueFalsePayload(false, List.of(new TrueFalseStatement(SECRET, SECRET))));
		JsonNode answer = json("[\"true\"]");

		// when marks and acceptedAnswers are read from each corrupt payload, and marks from the valid payload with two units
		// then each call throws IllegalStateException and the message does not hold a stored value
		for (TrueFalsePayload payload : corrupt) {
			assertGuard(() -> type.marks(payload, answer, CONTEXT));
			assertGuard(() -> type.acceptedAnswers(payload, answer));
		}
		assertGuard(() -> type.marks(valid, json("[\"true\", \"false\"]"), CONTEXT));
	}

	private static TestOption option(String text, Boolean correct) {
		return new TestOption(text, correct);
	}

	private static TestQuestion question(TestOption... options) {
		return new TestQuestion(SECRET, false, List.of(options));
	}
}
