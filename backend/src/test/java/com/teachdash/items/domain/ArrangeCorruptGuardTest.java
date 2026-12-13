package com.teachdash.items.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.items.domain.matching.MatchingItemType;
import com.teachdash.items.domain.matching.MatchingPair;
import com.teachdash.items.domain.matching.MatchingPayload;
import com.teachdash.items.domain.reorder.ReorderEntry;
import com.teachdash.items.domain.reorder.ReorderItemType;
import com.teachdash.items.domain.reorder.ReorderPayload;
import com.teachdash.items.domain.sort.SortColumn;
import com.teachdash.items.domain.sort.SortItemType;
import com.teachdash.items.domain.sort.SortPayload;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Design decision 8: marks and projections of matching, reorder and sort throw without a stored value on a corrupt snapshot. */
class ArrangeCorruptGuardTest {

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

	private static MatchingPair pair(String left, String right) {
		return new MatchingPair(left, right);
	}

	private static List<MatchingPair> pairs(int count) {
		List<MatchingPair> pairs = new ArrayList<>();
		for (int i = 0; i < count; i++) {
			pairs.add(pair(SECRET + "l" + i, SECRET + "r" + i));
		}
		return pairs;
	}

	private static ReorderEntry entry(String... units) {
		return new ReorderEntry(Arrays.asList(units), null);
	}

	private static List<ReorderEntry> entries(int count) {
		List<ReorderEntry> entries = new ArrayList<>();
		for (int i = 0; i < count; i++) {
			entries.add(entry(SECRET, "b"));
		}
		return entries;
	}

	private static SortColumn column(String title, String... words) {
		return new SortColumn(title, Arrays.asList(words));
	}

	private static List<SortColumn> columns(int count) {
		List<SortColumn> columns = new ArrayList<>();
		for (int i = 0; i < count; i++) {
			columns.add(column(SECRET + "t" + i, SECRET + "w" + i));
		}
		return columns;
	}

	@Test
	@DisplayName("A corrupt stored matching payload or answer makes marks and acceptedAnswers throw without a stored value")
	void aCorruptMatchingSnapshotThrowsWithoutAStoredValue() {
		// given the matching type, corrupt payloads that hold the secret value and a valid answer
		MatchingItemType type = new MatchingItemType();
		List<MatchingPayload> corrupt = List.of(
				new MatchingPayload(null),
				new MatchingPayload(Arrays.asList((MatchingPair) null, pair("a", "b"))),
				new MatchingPayload(List.of(pair(SECRET, null), pair("a", "b"))),
				new MatchingPayload(List.of(pair(null, SECRET), pair("a", "b"))),
				new MatchingPayload(pairs(1)),
				new MatchingPayload(pairs(26)));
		JsonNode answer = json("[\"" + SECRET + "\", null]");

		// when marks and acceptedAnswers are read from each corrupt payload
		// then each call throws IllegalStateException and the message does not hold a stored value
		for (MatchingPayload payload : corrupt) {
			assertGuard(() -> type.marks(payload, answer, CONTEXT));
			assertGuard(() -> type.acceptedAnswers(payload, answer));
		}
		// and so does a stored answer that is not a list, read with a valid payload
		MatchingPayload valid = new MatchingPayload(pairs(2));
		for (String stored : List.of("\"" + SECRET + "\"", "{\"" + SECRET + "\": 1}", "5", "null")) {
			assertGuard(() -> type.marks(valid, json(stored), CONTEXT));
			assertGuard(() -> type.acceptedAnswers(valid, json(stored)));
		}
	}

	@Test
	@DisplayName("A corrupt stored reorder payload or answer makes marks and acceptedAnswers throw without a stored value")
	void aCorruptReorderSnapshotThrowsWithoutAStoredValue() {
		// given the reorder type, corrupt payloads that hold the secret value and a valid answer
		ReorderItemType type = new ReorderItemType();
		List<ReorderPayload> corrupt = List.of(
				new ReorderPayload("words", null),
				new ReorderPayload("words", List.of()),
				new ReorderPayload("words", Arrays.asList((ReorderEntry) null)),
				new ReorderPayload("words", List.of(new ReorderEntry(null, SECRET))),
				new ReorderPayload("words", List.of(entry(SECRET, null))),
				new ReorderPayload("words", List.of(entry(SECRET))),
				new ReorderPayload("words", entries(26)));
		JsonNode answer = json("[[\"" + SECRET + "\", \"b\"]]");

		// when marks and acceptedAnswers are read from each corrupt payload
		// then each call throws IllegalStateException and the message does not hold a stored value
		for (ReorderPayload payload : corrupt) {
			assertGuard(() -> type.marks(payload, answer, CONTEXT));
			assertGuard(() -> type.acceptedAnswers(payload, answer));
		}
		// and so does a stored answer that is not a list, read with a valid payload
		ReorderPayload valid = new ReorderPayload("words", entries(2));
		for (String stored : List.of("\"" + SECRET + "\"", "{\"" + SECRET + "\": 1}", "5", "null")) {
			assertGuard(() -> type.marks(valid, json(stored), CONTEXT));
			assertGuard(() -> type.acceptedAnswers(valid, json(stored)));
		}
	}

	@Test
	@DisplayName("A corrupt stored sort payload or answer makes marks and acceptedAnswers throw without a stored value")
	void aCorruptSortSnapshotThrowsWithoutAStoredValue() {
		// given the sort type, corrupt payloads that hold the secret value and a valid answer
		SortItemType type = new SortItemType();
		List<SortPayload> corrupt = List.of(
				new SortPayload(null),
				new SortPayload(Arrays.asList((SortColumn) null, column("a", "b"))),
				new SortPayload(List.of(new SortColumn(null, List.of(SECRET)), column("a", "b"))),
				new SortPayload(List.of(new SortColumn(SECRET, null), column("a", "b"))),
				new SortPayload(List.of(column(SECRET, SECRET, null), column("a", "b"))),
				new SortPayload(columns(1)),
				new SortPayload(columns(11)));
		JsonNode answer = json("[[\"" + SECRET + "\"], []]");

		// when marks and acceptedAnswers are read from each corrupt payload
		// then each call throws IllegalStateException and the message does not hold a stored value
		for (SortPayload payload : corrupt) {
			assertGuard(() -> type.marks(payload, answer, CONTEXT));
			assertGuard(() -> type.acceptedAnswers(payload, answer));
		}
		// and so does a stored answer that is not a list, read with a valid payload
		SortPayload valid = new SortPayload(columns(2));
		for (String stored : List.of("\"" + SECRET + "\"", "{\"" + SECRET + "\": 1}", "5", "null")) {
			assertGuard(() -> type.marks(valid, json(stored), CONTEXT));
			assertGuard(() -> type.acceptedAnswers(valid, json(stored)));
		}
	}
}
