package com.teachdash.enrolment.domain;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.teachdash.common.ApiException;

/**
 * Limits the mails a teacher triggers (new student, existing student, reset link) in fixed windows that
 * start at the first mail. A slot is taken before the mail is queued and is not given back. In memory only:
 * a restart resets it. When the store is full, a new teacher evicts the entry whose window ends soonest
 * among those below the limit; locked entries go only when all are locked.
 */
@Component
class TeacherMailLimiter {

	private final Clock clock;
	private final int max;
	private final Duration window;
	private final int maxKeys;
	private final Map<UUID, Entry> entries = new LinkedHashMap<>();

	@Autowired
	TeacherMailLimiter(
			Clock clock,
			@Value("${teachdash.rate-limit.teacher-mail.max}") int max,
			@Value("${teachdash.rate-limit.teacher-mail.window}") Duration window,
			@Value("${teachdash.rate-limit.max-keys}") int maxKeys) {
		this.clock = clock;
		this.max = max;
		this.window = window;
		this.maxKeys = maxKeys;
	}

	/** Takes a slot, or throws 429 with Retry-After and counts nothing. */
	synchronized void take(UUID teacherId) {
		Instant now = clock.instant();
		Entry entry = entries.get(teacherId);
		if (entry != null && expired(entry, now)) {
			entry = null;
		}
		if (entry != null && entry.count >= max) {
			Duration left = Duration.between(now, entry.start.plus(window));
			long seconds = left.plusNanos(999_999_999).getSeconds();
			throw ApiException.rateLimited(Math.max(1, Math.min(seconds, window.getSeconds())));
		}
		if (entry == null) {
			entries.remove(teacherId);
			makeRoom(now);
			entry = new Entry(now);
			entries.put(teacherId, entry);
		}
		entry.count++;
	}

	private static final class Entry {

		private final Instant start;
		private int count;

		Entry(Instant start) {
			this.start = start;
		}
	}

	/** Entries are kept in the order their windows started, so the soonest to end is first. */
	private void makeRoom(Instant now) {
		if (entries.size() < maxKeys) {
			return;
		}
		Iterator<Entry> oldest = entries.values().iterator();
		while (oldest.hasNext() && expired(oldest.next(), now)) {
			oldest.remove();
		}
		if (entries.size() < maxKeys) {
			return;
		}
		Iterator<Entry> belowLimit = entries.values().iterator();
		while (belowLimit.hasNext()) {
			if (belowLimit.next().count < max) {
				belowLimit.remove();
				return;
			}
		}
		Iterator<Entry> soonest = entries.values().iterator();
		soonest.next();
		soonest.remove();
	}

	private boolean expired(Entry entry, Instant now) {
		return !now.isBefore(entry.start.plus(window));
	}
}
