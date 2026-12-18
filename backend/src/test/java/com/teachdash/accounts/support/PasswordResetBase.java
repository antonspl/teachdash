package com.teachdash.accounts.support;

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

	/** The headers as sorted "name: value" lines without Date, so two answers can be compared. */
	protected static String headersWithoutDate(Response response) {
		return response.getHeaders().asList().stream()
				.filter(header -> !"Date".equalsIgnoreCase(header.getName()))
				.map(header -> header.getName() + ": " + header.getValue())
				.sorted()
				.collect(Collectors.joining("\n"));
	}
}
