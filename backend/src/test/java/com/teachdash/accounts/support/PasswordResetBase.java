package com.teachdash.accounts.support;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.lessThanOrEqualTo;

import java.util.Map;
import java.util.stream.Collectors;

import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** Helpers of the password reset scenarios (accounts R18); the executor of the background work is chosen by each subclass. */
public abstract class PasswordResetBase extends SmtpModeTest {

	protected static final String RESETS = "/api/password-resets";

	protected static Response requestReset(TestClient client, String email) {
		return client.post(RESETS, Map.of("email", email));
	}

	/** A client whose requests come from the given address. */
	protected TestClient fromIp(String ip) {
		return newClient().withHeader("X-Forwarded-For", ip);
	}

	protected static void assertRateLimited(Response response) {
		response.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}

	protected static void assertRateLimited(Response response, long minRetryAfter, long maxRetryAfter) {
		assertRateLimited(response);
		long retryAfter = Long.parseLong(response.header("Retry-After"));
		assertThat(retryAfter, greaterThanOrEqualTo(minRetryAfter));
		assertThat(retryAfter, lessThanOrEqualTo(maxRetryAfter));
	}

	/** The headers as sorted "name: value" lines without Date, so two answers can be compared. */
	protected static String headersWithoutDate(Response response) {
		return response.getHeaders().asList().stream()
				.filter(header -> !"Date".equalsIgnoreCase(header.getName()))
				.map(header -> header.getName() + ": " + header.getValue())
				.sorted()
				.collect(Collectors.joining("\n"));
	}
}
