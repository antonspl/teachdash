package com.teachdash.live.domain;

import java.time.Clock;
import java.time.Instant;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.teachdash.answers.domain.AnswerSaved;
import com.teachdash.common.LessonContentDeleted;
import com.teachdash.live.persistence.LiveSessionRepository;

/** Receives the events after commit and hands them to the hub; no database work here. */
@Component
class LiveEventListener {

	private final LiveEventHub hub;

	private final LiveSessionRepository sessions;

	private final LiveSessionProperties properties;

	private final Clock clock;

	LiveEventListener(
			LiveEventHub hub,
			LiveSessionRepository sessions,
			LiveSessionProperties properties,
			Clock clock) {
		this.hub = hub;
		this.sessions = sessions;
		this.properties = properties;
		this.clock = clock;
	}

	@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
	void onAnswerSaved(AnswerSaved event) {
		hub.answerSaved(event.studentId(), event.lessonId(), event.itemId());
	}

	@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
	void onSessionEnded(LiveSessionEnded event) {
		hub.sessionEnded(event.sessionId(), event.endedAt());
	}

	@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
	void onStateChanged(LiveStateChanged event) {
		hub.stateChanged(event.sessionId());
	}

	/** A deleted part or item may have cleared the stored state of a session of the lesson; the hub re-reads it. */
	@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
	void onLessonContentDeleted(LessonContentDeleted event) {
		Instant cutoff = clock.instant().minus(properties.maxDuration());
		sessions.findActiveSessionIdsForLesson(event.lessonId(), cutoff).forEach(hub::stateChanged);
	}
}
