package com.teachdash.accounts.domain;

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

/**
 * Limits current-password checks of password changes per user in fixed windows that start at the first
 * attempt. A slot is reserved before the check: counting and rejecting happen in one step. In memory only:
 * a restart resets it. When the store is full, a new user evicts the entry whose window ends soonest among
 * those below the limit; locked entries go only when all are locked.
 */
@Component
class PasswordChangeLimiter {

	private final Clock clock;
	private final int max;
	private final Duration window;
	private final int maxKeys;
	private final Map<UUID, Entry> entries = new LinkedHashMap<>();

	@Autowired
	PasswordChangeLimiter(
			Clock clock,
			@Value("${teachdash.rate-limit.password-change-user.max}") int max,
			@Value("${teachdash.rate-limit.password-change-user.window}") Duration window,
			@Value("${teachdash.rate-limit.max-keys}") int maxKeys) {
		this.clock = clock;
		this.max = max;
		this.window = window;
		this.maxKeys = maxKeys;
	}

	/**
	 * Reserves a slot, or rejects with Retry-After and counts nothing. firstHit is true once per locked entry
	 * and window, so a lockout is logged once.
	 */
	synchronized Reservation reserve(UUID userId) {
		Instant now = clock.instant();
		Entry entry = entries.get(userId);
		if (entry != null && expired(entry, now)) {
			entry = null;
		}
		if (entry != null && entry.count >= max) {
			Duration left = Duration.between(now, entry.start.plus(window));
			long seconds = left.plusNanos(999_999_999).getSeconds();
			long retryAfter = Math.max(1, Math.min(seconds, window.getSeconds()));
			boolean first = !entry.hitLogged;
			entry.hitLogged = true;
			return new Reservation(retryAfter, first, null, null);
		}
		if (entry == null) {
			entries.remove(userId);
			makeRoom(now);
			entry = new Entry(now);
			entries.put(userId, entry);
		}
		entry.count++;
		return new Reservation(0, false, userId, entry.start);
	}

	/** Gives the slot back, only in the window it was reserved in. */
	synchronized void release(Reservation reservation) {
		if (reservation.userId() == null) {
			return;
		}
		Entry entry = entries.get(reservation.userId());
		if (entry == null || !entry.start.equals(reservation.start())) {
			return;
		}
		entry.count--;
		if (entry.count <= 0) {
			entries.remove(reservation.userId());
		}
	}

	synchronized void reset(UUID userId) {
		entries.remove(userId);
	}

	record Reservation(
			long retryAfterSeconds,
			boolean firstHit,
			UUID userId,
			Instant start) {
	}

	private static final class Entry {

		private final Instant start;
		private int count;
		private boolean hitLogged;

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
