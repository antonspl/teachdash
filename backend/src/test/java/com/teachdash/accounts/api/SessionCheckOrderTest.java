package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.notNullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

class SessionCheckOrderTest extends ApiTest {

	@MockitoSpyBean
	private UserRepository users;

	@Test
	@DisplayName("[accounts/R27-S1] The session check's 500 carries the security headers")
	void theSessionChecksFiveHundredCarriesTheSecurityHeaders() {
		// given a GET request with a session
		UUID id = createTeacher("teacher@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("teacher@example.com");
		doThrow(new IllegalStateException("connection to db-host-7 refused")).when(users).findById(id);

		// when the user lookup fails during the session check
		Response response = teacher.get("/api/me");

		// then the response is 500 with code INTERNAL_ERROR and carries the security headers
		response.then().statusCode(500)
				.body("code", equalTo("INTERNAL_ERROR"))
				.header("X-Content-Type-Options", notNullValue())
				.header("X-Frame-Options", notNullValue());
	}

	@Test
	@DisplayName("[accounts/R27-S2] A cross-site POST without a CSRF token costs no user lookup")
	void aCrossSitePostWithoutACsrfTokenCostsNoUserLookup() {
		// given a logged-in teacher
		createTeacher("teacher@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("teacher@example.com").withoutCsrfHeader();
		clearInvocations(users);

		// when a POST with the session cookie and no CSRF token is sent to an endpoint that changes data
		Response response = teacher.post("/api/me/password",
				Map.of("currentPassword", "teacher-pass-1", "newPassword", "brand-new-pass-1"));

		// then the response is 403 with code CSRF_INVALID and the user table was not read for it
		response.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		verify(users, never()).findById(any());
	}
}
