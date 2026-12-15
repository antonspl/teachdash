package com.teachdash.live.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.answers.persistence.AnswerRepository;
import com.teachdash.common.ApiException;
import com.teachdash.items.domain.ItemType;
import com.teachdash.items.domain.ItemTypeRegistry;
import com.teachdash.live.persistence.LiveSessionRepository;

import tools.jackson.databind.json.JsonMapper;

/**
 * The draft PUT when the session or the item goes away between its first checks and the put (design decision D25,
 * live-lesson R14): the answer is 404, the store holds nothing of the session and the teacher is told nothing.
 */
class LiveDraftServiceRaceTest {

	private final UUID student = UUID.randomUUID();

	private final UUID lesson = UUID.randomUUID();

	private final UUID item = UUID.randomUUID();

	private final StudentLiveSessionResponse session = new StudentLiveSessionResponse(UUID.randomUUID(),
			UUID.randomUUID(), lesson, "Past simple", "Teacher A", Instant.parse("2026-01-01T10:00:00Z"));

	private LiveDraftStore store;

	private LiveSessionService sessions;

	private AnswerRepository answers;

	private LiveEventHub hub;

	private LiveDraftService service;

	@BeforeEach
	void setUp() {
		store = new LiveDraftStore();
		sessions = mock(LiveSessionService.class);
		answers = mock(AnswerRepository.class);
		hub = mock(LiveEventHub.class);
		ItemType<?> freeText = mock(ItemType.class);
		when(freeText.answerable()).thenReturn(true);
		ItemTypeRegistry registry = mock(ItemTypeRegistry.class);
		when(registry.find("free-text")).thenAnswer(call -> Optional.of(freeText));
		service = new LiveDraftService(store, mock(LiveDraftRateLimiter.class), sessions,
				mock(LiveSessionRepository.class), new LiveSessionProperties(10, java.time.Duration.ofHours(12),
						java.time.Duration.ofHours(1), 50),
				answers, registry, hub, JsonMapper.builder().build(),
				Clock.fixed(Instant.parse("2026-01-01T10:05:00Z"), ZoneOffset.UTC));
	}

	@Test
	@DisplayName("D25: a session that ended or a student removed between the check and the put leaves no draft")
	void aSessionThatEndedBetweenTheCheckAndThePutLeavesNoDraft() {
		// given the session is found before the put and gone after it
		when(sessions.studentSession(student)).thenReturn(Optional.of(session), Optional.empty());
		when(answers.findItemTypeUnlocked(lesson, item)).thenReturn(Optional.of("free-text"));

		// when the student sends a draft
		ApiException thrown = assertThrows(ApiException.class,
				() -> service.send(student, item.toString(), "{\"answer\": \"text\"}"));

		// then the answer is 404, the store holds nothing of the session and the hub was told nothing
		assertEquals(404, thrown.status().value());
		assertFalse(store.holdsDraftsOf(session.id()));
		assertFalse(store.sessionIds().contains(session.id()));
		verifyNoInteractions(hub);
	}

	@Test
	@DisplayName("D25: an item deleted between the check and the put leaves no draft")
	void anItemDeletedBetweenTheCheckAndThePutLeavesNoDraft() {
		// given the item is found before the put and gone after it
		when(sessions.studentSession(student)).thenReturn(Optional.of(session));
		when(answers.findItemTypeUnlocked(lesson, item)).thenReturn(Optional.of("free-text"), Optional.empty());

		// when the student sends a draft
		ApiException thrown = assertThrows(ApiException.class,
				() -> service.send(student, item.toString(), "{\"answer\": \"text\"}"));

		// then the answer is 404, the store holds nothing of the session and the hub was told nothing
		assertEquals(404, thrown.status().value());
		assertFalse(store.holdsDraftsOf(session.id()));
		assertFalse(store.sessionIds().contains(session.id()));
		verifyNoInteractions(hub);
	}

	@Test
	@DisplayName("D25: a send with both checks passing is kept and announced")
	void aSendWithBothChecksPassingIsKeptAndAnnounced() {
		// given the session and the item are there for both lookups
		when(sessions.studentSession(student)).thenReturn(Optional.of(session));
		when(answers.findItemTypeUnlocked(lesson, item)).thenReturn(Optional.of("free-text"));

		// when the student sends a draft
		service.send(student, item.toString(), "{\"answer\": \"text\"}");

		// then the store holds it and the hub was told
		assertTrue(store.holdsDraftsOf(session.id()));
		verify(hub).draftChanged(session.id(), student, item);
	}
}
