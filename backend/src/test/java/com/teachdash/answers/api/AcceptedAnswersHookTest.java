package com.teachdash.answers.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.items.domain.AnswerContext;
import com.teachdash.items.domain.AnswerResult;
import com.teachdash.items.domain.ItemType;
import com.teachdash.items.domain.choice.TestItemType;
import com.teachdash.items.domain.dropdown.DropdownItemType;
import com.teachdash.items.domain.gapfill.GapFillItemType;
import com.teachdash.items.domain.gapfill.GapFillPayload;
import com.teachdash.items.domain.gapfill.GapFillSegment;
import com.teachdash.items.domain.normalise.AnswerNormalisationProperties;
import com.teachdash.items.domain.normalise.AnswerNormalisationProperties.LanguageSettings;
import com.teachdash.items.domain.normalise.AnswerNormaliser;
import com.teachdash.items.domain.normalise.CourseNormalisation;
import com.teachdash.items.domain.normalise.NormalisationRules;
import com.teachdash.items.domain.photo.PhotoAnswerItemType;
import com.teachdash.items.domain.truefalse.TrueFalseItemType;
import com.teachdash.items.domain.voice.VoiceRecordingItemType;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** answers R8-S6: the accepted-answers hook, the marks hook and the auto-checked flag of the item types. */
class AcceptedAnswersHookTest {

	private static final JsonMapper MAPPER = JsonMapper.builder().build();

	private static final AnswerNormalisationProperties SHIPPED = new AnswerNormalisationProperties(
			java.util.Map.of("en", new LanguageSettings("en", List.of())));

	private static GapFillSegment text(String text) {
		return new GapFillSegment("text", text, null);
	}

	private static GapFillSegment gap(String... answers) {
		return new GapFillSegment("gap", null, List.of(answers));
	}

	private static GapFillPayload payload(GapFillSegment... segments) {
		return new GapFillPayload(List.of(segments));
	}

	/** An item type that does not override the accepted-answers hook. */
	private static final class PlainType implements ItemType<Object> {

		@Override
		public String code() {
			return "plain";
		}

		@Override
		public Class<Object> payloadClass() {
			return Object.class;
		}

		@Override
		public Object studentView(Object payload) {
			return payload;
		}
	}

	@Test
	@DisplayName("[answers/R8-S6] A type without a projection gives null, a gap-fill answer gives one array per gap, and a corrupt payload fails")
	void aTypeWithoutAProjectionGivesNull() {
		// given a type that overrides none of the hooks, the voice-recording, photo-answer, dropdown, test and true-false types
		PlainType plain = new PlainType();
		// and a gap-fill payload with three gaps, the answer ["kitty", "dog", "mat"] and an en course normalisation
		GapFillItemType gapFill = new GapFillItemType();
		GapFillPayload valid = payload(
				text("Fill: "), gap("cat", "kitty"), text(" sat "), gap("sat"), text(" on "), gap("mat"));
		JsonNode answer = MAPPER.readTree("[\"kitty\",\"dog\",\"mat\"]");
		CourseNormalisation en = new AnswerNormaliser(SHIPPED, NormalisationRules.standard())
				.forLanguages("en", null);
		AnswerContext context = new AnswerContext(null, null, null, null, en);
		// and the gap-fill payloads with no segments, an unknown segment type, a gap with null answers and one with empty answers
		GapFillPayload noSegments = new GapFillPayload(List.of());
		GapFillPayload unknownSegment = payload(text("Fill: "), new GapFillSegment("mystery", null, List.of("cat")));
		GapFillPayload nullAnswers = payload(text("Fill: "), new GapFillSegment("gap", null, null));
		GapFillPayload emptyAnswers = payload(text("Fill: "), new GapFillSegment("gap", null, List.of()));

		// when the accepted-answers hook, the marks hook and the flag are read from the type with no overrides and from the gap-fill payload
		List<List<String>> plainAccepted = plain.acceptedAnswers("any payload", answer);
		List<AnswerResult> plainMarks = plain.marks("any payload", answer, context);
		List<List<String>> validAccepted = gapFill.acceptedAnswers(valid, answer);
		List<AnswerResult> validMarks = gapFill.marks(valid, answer, context);

		// then the type with no overrides gives null, null and false
		assertNull(plainAccepted);
		assertNull(plainMarks);
		assertFalse(plain.autoChecked());
		// and the flag is false for voice-recording and photo-answer and true for dropdown, test and true-false
		assertFalse(new VoiceRecordingItemType().autoChecked());
		assertFalse(new PhotoAnswerItemType().autoChecked());
		assertTrue(new DropdownItemType().autoChecked());
		assertTrue(new TestItemType().autoChecked());
		assertTrue(new TrueFalseItemType().autoChecked());
		// and the gap-fill payload gives one list per gap in gap order, with none of the other payload properties
		assertEquals(List.of(List.of("cat", "kitty"), List.of("sat"), List.of("mat")), validAccepted);
		assertFalse(validAccepted.toString().contains("Fill"));
		// and the marks ["correct", "wrong", "correct"] and the flag true
		assertEquals(List.of(AnswerResult.CORRECT, AnswerResult.WRONG, AnswerResult.CORRECT), validMarks);
		assertTrue(gapFill.autoChecked());
		// and for each corrupt payload both hooks throw
		for (GapFillPayload corrupt : List.of(noSegments, unknownSegment, nullAnswers, emptyAnswers)) {
			assertThrows(RuntimeException.class, () -> gapFill.acceptedAnswers(corrupt, answer));
			assertThrows(RuntimeException.class, () -> gapFill.marks(corrupt, answer, context));
		}
	}
}
