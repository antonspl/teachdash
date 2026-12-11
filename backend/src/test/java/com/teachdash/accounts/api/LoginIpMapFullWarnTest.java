package com.teachdash.accounts.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.time.Duration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.media.support.LogCapture;
import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** D26: a WARN while the login IP map is full and a new key is let through, once per minute, outcome only. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-ip.max=1000000",
		"teachdash.rate-limit.login-ip.window=10m",
		"teachdash.rate-limit.max-keys=1" })
class LoginIpMapFullWarnTest extends ApiTest {

	private static final String EMAIL = "d26-warn@example.com";

	private void loginFrom(String ip) {
		TestClient client = newClient().withHeader("X-Forwarded-For", ip);
		client.login(EMAIL, "wrong-password-1");
	}

	@Test
	@DisplayName("A full login IP map logs one WARN per minute without an IP or an email (D26)")
	void aFullLoginIpMapLogsOneWarnPerMinute() {
		try (LogCapture logs = new LogCapture()) {
			// given a login IP map of one key that is full
			loginFrom("203.0.113.126");

			// when two logins from new IPs arrive in the same minute
			loginFrom("198.51.100.126");
			loginFrom("192.0.2.126");
			// then exactly one WARN is logged, with no IP and no email in it
			var first = logs.warnMessages("RateLimitFilter");
			assertEquals(1, first.size());
			assertFalse(first.get(0).contains("198.51.100.126") || first.get(0).contains("192.0.2.126")
					|| first.get(0).contains("203.0.113.126") || first.get(0).contains(EMAIL));

			// when a minute passes and another new IP arrives
			testClock().advance(Duration.ofMinutes(1));
			loginFrom("192.0.2.127");
			// then a second WARN is logged
			assertEquals(2, logs.warnMessages("RateLimitFilter").size());
		}
	}
}
