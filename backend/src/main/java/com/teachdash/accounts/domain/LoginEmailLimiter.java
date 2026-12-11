package com.teachdash.accounts.domain;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Counts failed logins per email in a fixed window that starts at the first failure. In memory only:
 * a restart resets it. When the store is full, a failure of a new email is not recorded.
 */
@Component
class LoginEmailLimiter {

	private static final Duration SWEEP_INTERVAL = Duration.ofSeconds(1);

	private final Clock clock;
	private final int max;
	private final Duration window;
	private final int maxKeys;
	private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();
	private final AtomicReference<Instant> lastSweep = new AtomicReference<>(Instant.MIN);

	@org.springframework.beans.factory.annotation.Autowired
	LoginEmailLimiter(
			Clock clock,
			@Value("${teachdash.rate-limit.login-email.max}") int max,
			@Value("${teachdash.rate-limit.login-email.window}") Duration window,
			@Value("${teachdash.rate-limit.max-keys}") int maxKeys) {
		this.clock = clock;
		this.max = max;
		this.window = window;
		this.maxKeys = maxKeys;
	}

	// STUB (login-rate-limiting 4.1): pass 2 builds the pair counter from these arguments; the pair part is ignored for now.
	LoginEmailLimiter(
			Clock clock,
			int emailIpMax,
			Duration emailIpWindow,
			int emailMax,
			Duration emailWindow,
			int maxKeys) {
		this(clock, emailMax, emailWindow, maxKeys);
	}

	// STUB (login-rate-limiting 4.1): pass 2 implements the atomic pair and email reserve (D22, D23, D27).
	Reservation reserve(String email, String ipKey) {
		return new Reservation(0, false);
	}

	// STUB (login-rate-limiting 4.1): pass 2 gives the slot back, only in the window it was reserved in (D27).
	void release(Reservation reservation) {
	}

	record Reservation(
			long retryAfterSeconds,
			boolean firstHit) {
	}

	/** Returns 0 when a login may proceed, otherwise the Retry-After seconds. Does not count. */
	long retryAfterSeconds(String email) {
		Instant now = clock.instant();
		Window current = windows.get(key(email));
		if (current == null || expired(current, now) || current.failures() < max) {
			return 0;
		}
		Duration left = Duration.between(now, current.start().plus(window));
		long seconds = left.plusNanos(999_999_999).getSeconds();
		return Math.max(1, Math.min(seconds, window.getSeconds()));
	}

	void recordFailure(String email) {
		Instant now = clock.instant();
		sweepIfFull(now);
		windows.compute(key(email), (k, current) -> {
			if (current == null || expired(current, now)) {
				if (current == null && windows.size() >= maxKeys) {
					return null;
				}
				return new Window(now, 1, new AtomicBoolean());
			}
			return new Window(current.start(), current.failures() + 1, current.hitLogged());
		});
	}

	/** True only for the first call per email in a window, so a lockout is logged once. */
	boolean firstHitInWindow(String email) {
		Window current = windows.get(key(email));
		return current != null && current.hitLogged().compareAndSet(false, true);
	}

	void reset(String email) {
		windows.remove(key(email));
	}

	private static String key(String email) {
		return email.toLowerCase(Locale.ROOT);
	}

	private void sweepIfFull(Instant now) {
		if (windows.size() < maxKeys) {
			return;
		}
		Instant last = lastSweep.get();
		if (now.isBefore(last.plus(SWEEP_INTERVAL)) || !lastSweep.compareAndSet(last, now)) {
			return;
		}
		windows.values().removeIf(w -> expired(w, now));
	}

	private boolean expired(Window w, Instant now) {
		return !now.isBefore(w.start().plus(window));
	}

	private record Window(
			Instant start,
			int failures,
			AtomicBoolean hitLogged) {
	}
}
