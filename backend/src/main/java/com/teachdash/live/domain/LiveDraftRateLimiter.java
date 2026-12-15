package com.teachdash.live.domain;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.teachdash.common.ApiException;

/** Counts the draft requests of a student in a fixed window of one minute. */
@Component
class LiveDraftRateLimiter {

	private static final Duration WINDOW = Duration.ofMinutes(1);

	private static final class Window {

		final Instant start;

		int count;

		Window(Instant start) {
			this.start = start;
		}
	}

	private final Clock clock;

	private final LiveSessionProperties properties;

	private final Map<UUID, Window> windows = new HashMap<>();

	private Instant lastPurge;

	LiveDraftRateLimiter(Clock clock, LiveSessionProperties properties) {
		this.clock = clock;
		this.properties = properties;
		this.lastPurge = clock.instant();
	}

	/** Counts one request; throws 429 with Retry-After when the student is over the limit of the window. */
	synchronized void count(UUID studentId) {
		Instant now = clock.instant();
		purge(now);
		Window window = windows.get(studentId);
		if (window == null || !now.isBefore(window.start.plus(WINDOW))) {
			window = new Window(now);
			windows.put(studentId, window);
		}
		if (window.count >= properties.draftRate()) {
			Duration left = Duration.between(now, window.start.plus(WINDOW));
			long seconds = (left.toMillis() + 999) / 1000;
			throw ApiException.rateLimited(Math.max(1, Math.min(seconds, WINDOW.toSeconds())));
		}
		window.count++;
	}

	/** Keeps the map bounded: once a window has passed, the windows older than one are removed. */
	private void purge(Instant now) {
		if (now.isBefore(lastPurge.plus(WINDOW))) {
			return;
		}
		windows.values().removeIf(window -> !now.isBefore(window.start.plus(WINDOW)));
		lastPurge = now;
	}
}
