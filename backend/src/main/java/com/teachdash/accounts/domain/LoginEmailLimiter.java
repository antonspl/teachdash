package com.teachdash.accounts.domain;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Limits failed logins per (email, IP key) pair and per email in fixed windows that start at the first
 * attempt. A slot is reserved before the password check: counting and rejecting happen in one step, and a
 * rejection at one limit counts at neither. In memory only: a restart resets it. When a store is full, a
 * new key evicts the entry whose window ends soonest among those below their limit; locked entries go
 * only when all are locked.
 */
@Component
class LoginEmailLimiter {

	private final Clock clock;
	private final Counter pairs;
	private final Counter emails;

	@Autowired
	LoginEmailLimiter(
			Clock clock,
			@Value("${teachdash.rate-limit.login-email-ip.max}") int emailIpMax,
			@Value("${teachdash.rate-limit.login-email-ip.window}") Duration emailIpWindow,
			@Value("${teachdash.rate-limit.login-email.max}") int emailMax,
			@Value("${teachdash.rate-limit.login-email.window}") Duration emailWindow,
			@Value("${teachdash.rate-limit.max-keys}") int maxKeys) {
		this.clock = clock;
		this.pairs = new Counter(emailIpMax, emailIpWindow, maxKeys);
		this.emails = new Counter(emailMax, emailWindow, maxKeys);
	}

	/**
	 * Reserves a slot at both limits, or rejects with the longer Retry-After and counts at neither.
	 * firstHit is true once per locked entry and window, so a lockout is logged once.
	 */
	synchronized Reservation reserve(String email, String ipKey) {
		Instant now = clock.instant();
		String emailKey = email.toLowerCase(Locale.ROOT);
		String pairKey = emailKey + '\0' + ipKey;
		Entry pair = pairs.live(pairKey, now);
		Entry byEmail = emails.live(emailKey, now);
		long pairWait = pairs.retryAfterSeconds(pair, now);
		long emailWait = emails.retryAfterSeconds(byEmail, now);
		if (pairWait > 0 || emailWait > 0) {
			boolean pairFirst = pairWait > 0 && pair.markHitLogged();
			boolean emailFirst = emailWait > 0 && byEmail.markHitLogged();
			return new Reservation(Math.max(pairWait, emailWait), pairFirst || emailFirst, null, null, null, null);
		}
		Instant pairStart = pairs.count(pairKey, pair, now).start;
		Instant emailStart = emails.count(emailKey, byEmail, now).start;
		return new Reservation(0, false, pairKey, pairStart, emailKey, emailStart);
	}

	/** Gives the slot back, only in the window it was reserved in. */
	synchronized void release(Reservation reservation) {
		if (reservation.pairKey() == null) {
			return;
		}
		pairs.release(reservation.pairKey(), reservation.pairStart());
		emails.release(reservation.emailKey(), reservation.emailStart());
	}

	synchronized void reset(String email, String ipKey) {
		String emailKey = email.toLowerCase(Locale.ROOT);
		pairs.remove(emailKey + '\0' + ipKey);
		emails.remove(emailKey);
	}

	record Reservation(
			long retryAfterSeconds,
			boolean firstHit,
			String pairKey,
			Instant pairStart,
			String emailKey,
			Instant emailStart) {
	}

	private static final class Entry {

		private final Instant start;
		private int count;
		private boolean hitLogged;

		Entry(Instant start) {
			this.start = start;
		}

		boolean markHitLogged() {
			boolean first = !hitLogged;
			hitLogged = true;
			return first;
		}
	}

	/** Entries are kept in the order their windows started, so the soonest to end is first. Not thread-safe. */
	private static final class Counter {

		private final int max;
		private final Duration window;
		private final int maxKeys;
		private final Map<String, Entry> entries = new LinkedHashMap<>();

		Counter(int max, Duration window, int maxKeys) {
			this.max = max;
			this.window = window;
			this.maxKeys = maxKeys;
		}

		Entry live(String key, Instant now) {
			Entry entry = entries.get(key);
			return entry == null || expired(entry, now) ? null : entry;
		}

		long retryAfterSeconds(Entry entry, Instant now) {
			if (entry == null || entry.count < max) {
				return 0;
			}
			Duration left = Duration.between(now, entry.start.plus(window));
			long seconds = left.plusNanos(999_999_999).getSeconds();
			return Math.max(1, Math.min(seconds, window.getSeconds()));
		}

		Entry count(String key, Entry live, Instant now) {
			if (live != null) {
				live.count++;
				return live;
			}
			entries.remove(key);
			makeRoom(now);
			Entry entry = new Entry(now);
			entry.count = 1;
			entries.put(key, entry);
			return entry;
		}

		void release(String key, Instant start) {
			Entry entry = entries.get(key);
			if (entry == null || !entry.start.equals(start)) {
				return;
			}
			entry.count--;
			if (entry.count <= 0) {
				entries.remove(key);
			}
		}

		void remove(String key) {
			entries.remove(key);
		}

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
}
