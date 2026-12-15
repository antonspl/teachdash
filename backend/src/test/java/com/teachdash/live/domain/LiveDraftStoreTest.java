package com.teachdash.live.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class LiveDraftStoreTest {

	private static final Instant START = Instant.parse("2026-01-01T10:00:00Z");

	private final LiveDraftStore store = new LiveDraftStore();

	private final UUID session = UUID.randomUUID();

	private final UUID student = UUID.randomUUID();

	@Test
	@DisplayName("The cap replaces the draft with the oldest update, ties by the smallest item id")
	void theCapReplacesTheOldestAndTiesGoToTheSmallestItemId() {
		// given 50 drafts sent at the same time, the first of them with an earlier time
		UUID small = UUID.fromString("00000000-0000-0000-0000-000000000002");
		UUID smallest = UUID.fromString("00000000-0000-0000-0000-000000000001");
		store.put(session, student, small, "a", START);
		store.put(session, student, smallest, "b", START);
		for (int i = 0; i < LiveDraftStore.MAX_DRAFTS_PER_STUDENT - 2; i++) {
			store.put(session, student, UUID.randomUUID(), "c", START.plusSeconds(5));
		}

		// when a 51st draft arrives, and then a 52nd
		LiveDraftStore.Put first = store.put(session, student, UUID.randomUUID(), "d", START.plusSeconds(10));
		LiveDraftStore.Put second = store.put(session, student, UUID.randomUUID(), "e", START.plusSeconds(10));

		// then the two oldest, equal in time, went in the order of their ids
		assertEquals(Optional.of(smallest), first.replacedItemId());
		assertEquals(Optional.of(small), second.replacedItemId());
		assertEquals(LiveDraftStore.MAX_DRAFTS_PER_STUDENT, store.list(session, student).size());
	}
}
