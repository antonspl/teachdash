package com.teachdash.accounts.api;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.lessThanOrEqualTo;

import java.util.Map;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** Shared helpers of the R31 and R32 tests. */
abstract class PasswordLimitTestSupport extends ApiTest {

	protected static final String PASSWORD = "teacher-pass-1";
	protected static final String WRONG = "wrong-password-1";
	protected static final String NEW_PASSWORD = "brand-new-pass-1";

	/** A copy of the client's cookies that comes from the given address. */
	protected static TestClient from(TestClient client, String ip) {
		return client.snapshot().withHeader("X-Forwarded-For", ip);
	}

	protected static Response change(TestClient client, String currentPassword) {
		return client.post("/api/me/password", Map.of("currentPassword", currentPassword, "newPassword", NEW_PASSWORD));
	}

	protected static void assertRateLimited(Response response, long minRetryAfter, long maxRetryAfter) {
		response.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		long retryAfter = Long.parseLong(response.header("Retry-After"));
		assertThat(retryAfter, greaterThanOrEqualTo(minRetryAfter));
		assertThat(retryAfter, lessThanOrEqualTo(maxRetryAfter));
	}

	protected static void assertRateLimited(Response response) {
		response.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}

	protected static void assertWrongPassword(Response response) {
		response.then().statusCode(400).body("code", equalTo("WRONG_PASSWORD"));
	}
}
