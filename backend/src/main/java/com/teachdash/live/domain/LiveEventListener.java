package com.teachdash.live.domain;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.teachdash.answers.domain.AnswerSaved;
import com.teachdash.answers.domain.AnswerUpdated;
import com.teachdash.common.LessonContentDeleted;

/** Receives the events after commit and hands them to the hub; no database work here. */
@Component
class LiveEventListener {

	private final LiveEventHub hub;

	LiveEventListener(LiveEventHub hub) {
		this.hub = hub;
	}

	@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
	void onAnswerSaved(AnswerSaved event) {
		hub.answerSaved(event.studentId(), event.lessonId(), event.itemId());
	}

	@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
	void onAnswerUpdated(AnswerUpdated event) {
		hub.answerUpdated(event.studentId(), event.lessonId(), event.itemId());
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
		hub.lessonContentDeleted(event.lessonId());
	}
}
