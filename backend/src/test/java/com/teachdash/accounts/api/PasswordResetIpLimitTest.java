package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.not;

import java.time.Duration;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.accounts.support.SameThreadResetTest;

import io.restassured.response.Response;

/** R19 (S1-S4): the IP limit of password reset requests. Own context with an IP limit of 2. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-reset-ip.max=2",
		"teachdash.rate-limit.password-reset-ip.window=10m",
		"teachdash.rate-limit.password-reset-email.max=1000000",
		"teachdash.rate-limit.password-reset-email.window=1h" })
class PasswordResetIpLimitTest extends SameThreadResetTest {

	@Test
	@DisplayName("[accounts/R19-S1] A request over the IP limit is rejected")
	void aRequestOverTheIpLimitIsRejected() {
		// given a password reset IP limit of 2 requests per 10 minutes and a high address limit
		String known = address("anna.r19s1");
		String deactivated = address("bea.r19s1");
		createTeacher(known, "old-password-1");
		createUser("TEACHER", "Bea", deactivated, "old-password-2", false);
		var client = fromIp("203.0.113.131");

		// when a client from one IP requests a password reset three times, for a known, an unknown and a deactivated address
		Response first = requestReset(client, known);
		Response second = requestReset(client, address("cora.r19s1"));
		Response third = requestReset(client, deactivated);

		// then the first two responses are 202
		first.then().statusCode(202);
		second.then().statusCode(202);
		// and the third is 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		assertRateLimited(third, 1, 600);
	}

	@Test
	@DisplayName("[accounts/R19-S2] The IP limit is per IP and per endpoint")
	void theIpLimitIsPerIpAndPerEndpoint() {
		// given a password reset IP limit of 2 requests per 10 minutes, a high address limit, and a client from IP 1 that has used up the limit
		String email = address("anna.r19s2");
		createTeacher(email, "old-password-1");
		var ipOne = fromIp("203.0.113.132");
		requestReset(ipOne, email);
		requestReset(ipOne, email);

		// when a client from IP 2 requests a password reset, and the client from IP 1 logs in with a wrong password and then requests a password reset
		Response fromIpTwo = requestReset(fromIp("198.51.100.132"), email);
		Response loginFromIpOne = ipOne.login(email, "wrong-password-1");
		Response resetFromIpOne = requestReset(ipOne, email);

		// then the request from IP 2 is 202
		fromIpTwo.then().statusCode(202);
		// and the login from IP 1 is not 429
		loginFromIpOne.then().statusCode(not(429));
		// and the reset request from IP 1 is 429 with code RATE_LIMITED
		assertRateLimited(resetFromIpOne);
	}

	@Test
	@DisplayName("[accounts/R19-S3] The IP limit resets after the window")
	void theIpLimitResetsAfterTheWindow() {
		// given a password reset IP limit of 2 requests per 10 minutes, a high address limit, and a client that has used up the limit
		String email = address("anna.r19s3");
		createTeacher(email, "old-password-1");
		var client = fromIp("203.0.113.133");
		requestReset(client, email);
		requestReset(client, email);

		// when the client requests a password reset before the window ends, then 10 minutes pass and the client requests one again
		Response before = requestReset(client, email);
		testClock().advance(Duration.ofMinutes(10));
		Response after = requestReset(client, email);

		// then the first response is 429 with code RATE_LIMITED
		assertRateLimited(before);
		// and the second is 202
		after.then().statusCode(202);
	}

	@Test
	@DisplayName("[accounts/R19-S4] A limited request without a CSRF token or with an invalid body still gets 429")
	void aLimitedRequestWithoutACsrfTokenOrWithAnInvalidBodyStillGets429() {
		// given a password reset IP limit of 2 requests per 10 minutes and a client that has used up the limit
		String email = address("anna.r19s4");
		var client = fromIp("203.0.113.134");
		requestReset(client, email);
		requestReset(client, email);

		// when the client sends a request without a CSRF token, and then one with an invalid body
		Response withoutCsrf = fromIp("203.0.113.134").withoutCsrfHeader().post(RESETS, Map.of("email", email));
		Response invalidBody = client.post(RESETS, Map.of("email", "not-an-email"));

		// then both responses are 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		assertRateLimited(withoutCsrf, 1, 600);
		assertRateLimited(invalidBody, 1, 600);
	}
}
