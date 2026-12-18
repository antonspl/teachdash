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

import com.teachdash.common.ApiException;

/**
 * Limits password reset requests per normalised address in fixed windows that start at the first request.
 * Every request counts, whether or not an account has the address. In memory only: a restart resets it.
 * When the store is full, a new key evicts an entry below the limit first, then the one whose window ends
 * soonest.
 */
@Component
public class PasswordResetEmailLimiter {

	private final Clock clock;
	private final int max;
	private final Duration window;
	private final int maxKeys;
	// Entries are kept in the order their windows started, so the soonest to end is first.
	private final Map<String, Entry> entries = new LinkedHashMap<>();

	@Autowired
	PasswordResetEmailLimiter(
			Clock clock,
			@Value("${teachdash.rate-limit.password-reset-email.max}") int max,
			@Value("${teachdash.rate-limit.password-reset-email.window}") Duration window,
			@Value("${teachdash.rate-limit.max-keys}") int maxKeys) {
		this.clock = clock;
		this.max = max;
		this.window = window;
		this.maxKeys = maxKeys;
	}

	/** The one normalisation step for the limiter key and for the account lookup. */
	public static String normalize(String email) {
		return email.strip().toLowerCase(Locale.ROOT);
	}

	/** Counts the request, or throws a coded 429 when the address is over its limit. */
	public synchronized void acquire(String email) {
		Instant now = clock.instant();
		String key = normalize(email);
		Entry entry = entries.get(key);
		if (entry != null && expired(entry, now)) {
			entries.remove(key);
			entry = null;
		}
		if (entry == null) {
			makeRoom(now);
			entry = new Entry(now);
			entries.put(key, entry);
		}
		if (entry.count >= max) {
			throw ApiException.rateLimited(retryAfterSeconds(entry, now));
		}
		entry.count++;
	}

	private long retryAfterSeconds(Entry entry, Instant now) {
		Duration left = Duration.between(now, entry.start.plus(window));
		long seconds = left.plusNanos(999_999_999).getSeconds();
		return Math.max(1, Math.min(seconds, window.getSeconds()));
	}

	private void makeRoom(Instant now) {
		if (entries.size() < maxKeys) {
			return;
		}
		entries.values().removeIf(entry -> expired(entry, now));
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

	private static final class Entry {

		private final Instant start;
		private int count;

		Entry(Instant start) {
			this.start = start;
		}
	}
}
