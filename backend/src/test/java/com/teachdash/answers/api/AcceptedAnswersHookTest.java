package com.teachdash.answers.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.items.domain.ItemType;
import com.teachdash.items.domain.gapfill.GapFillItemType;
import com.teachdash.items.domain.gapfill.GapFillPayload;
import com.teachdash.items.domain.gapfill.GapFillSegment;

/** answers R8-S6: the accepted-answers hook of the item types. */
class AcceptedAnswersHookTest {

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
		// given a type that does not override the hook, a gap-fill payload with three gaps and four corrupt gap-fill payloads
		PlainType plain = new PlainType();
		GapFillItemType gapFill = new GapFillItemType();
		GapFillPayload valid = payload(
				text("Fill: "), gap("cat", "kitty"), text(" sat "), gap("sat"), text(" on "), gap("mat"));
		GapFillPayload noSegments = new GapFillPayload(List.of());
		GapFillPayload unknownSegment = payload(text("Fill: "), new GapFillSegment("mystery", null, List.of("cat")));
		GapFillPayload nullAnswers = payload(text("Fill: "), new GapFillSegment("gap", null, null));
		GapFillPayload emptyAnswers = payload(text("Fill: "), new GapFillSegment("gap", null, List.of()));

		// when the hook is called on all of them
		List<List<String>> plainResult = plain.acceptedAnswers("any payload");
		List<List<String>> validResult = gapFill.acceptedAnswers(valid);

		// then it gives null for the first
		assertNull(plainResult);
		// and for the gap-fill payload one list per gap in gap order, with none of the other payload properties
		assertEquals(List.of(List.of("cat", "kitty"), List.of("sat"), List.of("mat")), validResult);
		assertFalse(validResult.toString().contains("Fill"));
		// and for each corrupt payload it throws
		for (GapFillPayload corrupt : List.of(noSegments, unknownSegment, nullAnswers, emptyAnswers)) {
			assertThrows(RuntimeException.class, () -> gapFill.acceptedAnswers(corrupt));
		}
	}
}
