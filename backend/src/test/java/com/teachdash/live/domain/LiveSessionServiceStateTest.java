package com.teachdash.live.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.sql.SQLException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.live.persistence.LiveSessionRepository;
import com.teachdash.live.persistence.LiveSessionRepository.SessionRow;
import com.teachdash.live.persistence.LiveSessionRepository.StateRow;

import tools.jackson.databind.json.JsonMapper;

class LiveSessionServiceStateTest {

	private static final Instant NOW = Instant.parse("2026-12-14T10:00:00Z");

	private final UUID teacher = UUID.randomUUID();

	private final UUID session = UUID.randomUUID();

	private final UUID lesson = UUID.randomUUID();

	private final UUID part = UUID.randomUUID();

	private LiveSessionRepository sessions;

	private LiveSessionService service;

	@BeforeEach
	void setUp() {
		sessions = mock(LiveSessionRepository.class);
		LiveSessionProperties properties = new LiveSessionProperties(10, Duration.ofHours(12), Duration.ofHours(1), 50);
		service = new LiveSessionService(mock(UserRepository.class), sessions, properties,
				Clock.fixed(NOW, ZoneOffset.UTC), mock(ApplicationEventPublisher.class));
		SessionRow row = new SessionRow(session, UUID.randomUUID(), lesson, NOW.minusSeconds(60), null);
		when(sessions.findByIdAndTeacher(session, teacher)).thenReturn(Optional.of(row));
		when(sessions.lockByIdAndTeacher(session, teacher)).thenReturn(Optional.of(row));
		when(sessions.lockLesson(lesson, teacher)).thenReturn(true);
		when(sessions.lockPartInLesson(part, lesson, teacher)).thenReturn(true);
		when(sessions.findState(session)).thenReturn(Optional.of(new StateRow(null, null, null)));
	}

	private void put() {
		service.setState(teacher, session.toString(),
				JsonMapper.builder().build().readTree("{\"partId\":\"" + part + "\",\"itemId\":null}"));
	}

	@Test
	@DisplayName("[live-lesson/D24] A foreign key failure on the write is a 404")
	void aForeignKeyFailureOnTheWriteIsA404() {
		doThrow(new DataIntegrityViolationException("fk", new SQLException("deleted", "23503")))
				.when(sessions).updateState(any(), any(), any(), any());

		ApiException error = assertThrows(ApiException.class, this::put);

		assertEquals(HttpStatus.NOT_FOUND, error.status());
	}

	@Test
	@DisplayName("[live-lesson/D24] Any other integrity error on the write is rethrown")
	void anyOtherIntegrityErrorOnTheWriteIsRethrown() {
		DataIntegrityViolationException other = new DataIntegrityViolationException("unique",
				new SQLException("duplicate", "23505"));
		doThrow(other).when(sessions).updateState(any(), any(), any(), any());

		DataIntegrityViolationException thrown = assertThrows(DataIntegrityViolationException.class, this::put);

		assertSame(other, thrown);
	}
}
