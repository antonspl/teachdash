package com.teachdash.accounts.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doCallRealMethod;
import static org.mockito.Mockito.doThrow;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import com.teachdash.media.support.LogCapture;
import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** D24 (login-email INFO line once per lock) and D27 (a slot is released on an unexpected error). */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-email-ip.max=1000000",
		"teachdash.rate-limit.login-email.max=2",
		"teachdash.rate-limit.login-email.window=15m",
		"teachdash.rate-limit.login-ip.max=1000000" })
class LoginEmailSlotLogTest extends ApiTest {

	private static final String WRONG = "wrong-password-1";

	@MockitoSpyBean
	private PasswordEncoder passwordEncoder;

	private TestClient client() {
		return newClient().withHeader("X-Forwarded-For", "203.0.113.24");
	}

	@Test
	@DisplayName("The login-email lockout is logged once per lock (D24)")
	void theLockoutIsLoggedOncePerLock() {
		try (LogCapture logs = new LogCapture()) {
			// given an email locked after 2 failures
			client().login("d24-log@example.com", WRONG).then().statusCode(401);
			client().login("d24-log@example.com", WRONG).then().statusCode(401);

			// when three more attempts are rejected
			client().login("d24-log@example.com", WRONG).then().statusCode(429);
			client().login("d24-log@example.com", WRONG).then().statusCode(429);
			client().login("d24-log@example.com", WRONG).then().statusCode(429);

			// then the INFO line is logged once, without the email
			var lines = logs.infoMessages("AccountService");
			assertEquals(1, lines.size());
			assertEquals("Rate limit hit: login-email", lines.get(0));
		}
	}

	@Test
	@DisplayName("A slot is released when the password check fails unexpectedly (D27)")
	void aSlotIsReleasedOnAnUnexpectedError() {
		// given three unexpected failures, a runtime exception, an error, and a runtime exception
		doThrow(new IllegalStateException("boom"))
				.doThrow(new StackOverflowError())
				.doThrow(new IllegalStateException("boom"))
				.doCallRealMethod()
				.when(passwordEncoder).matches(any(), any());
		for (int i = 0; i < 3; i++) {
			client().login("d27-error@example.com", WRONG).then().statusCode(500);
		}

		// when two wrong passwords follow
		// then both are still 401 (the failed attempts held no slot) and the next one is 429
		client().login("d27-error@example.com", WRONG).then().statusCode(401);
		client().login("d27-error@example.com", WRONG).then().statusCode(401);
		client().login("d27-error@example.com", WRONG).then().statusCode(429);
	}
}
