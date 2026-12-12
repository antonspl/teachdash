package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** R14-S8. Own context: the whole IP store holds one key. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-ip.max=2",
		"teachdash.rate-limit.login-ip.window=10m",
		"teachdash.rate-limit.max-keys=1" })
class LoginIpFullStoreTest extends ApiTest {

	private static final String PASSWORD = "teacher-pass-1";

	@Test
	@DisplayName("[accounts/R14-S8] A full IP store lets a new IP through")
	void aFullIpStoreLetsANewIpThrough() {
		// given a login IP limit of 2 attempts per 10 minutes, max-keys of 1, an active teacher with a password, and a client from IP 1 that has used up the limit and filled the store
		createTeacher("r14s8@example.com", PASSWORD);
		TestClient ipOne = newClient().withHeader("X-Forwarded-For", "203.0.113.108");
		ipOne.login("r14s8@example.com", PASSWORD);
		ipOne.login("r14s8@example.com", PASSWORD);

		// when a client from IP 2 logs in with the correct password, and then the client from IP 1 logs in with the correct password
		var fromIpTwo = newClient().withHeader("X-Forwarded-For", "198.51.100.108").login("r14s8@example.com",
				PASSWORD);
		var fromIpOne = ipOne.login("r14s8@example.com", PASSWORD);

		// then the login from IP 2 is 200, not 429, and the login from IP 1 is 429 with code RATE_LIMITED
		fromIpTwo.then().statusCode(200);
		fromIpOne.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}
}
