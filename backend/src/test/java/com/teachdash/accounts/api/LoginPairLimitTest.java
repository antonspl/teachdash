package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** R15-S1, S12. Own context with a low pair limit and a high email limit and IP limit. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-email-ip.max=2",
		"teachdash.rate-limit.login-email-ip.window=15m",
		"teachdash.rate-limit.login-email.max=1000000",
		"teachdash.rate-limit.login-ip.max=1000000" })
class LoginPairLimitTest extends ApiTest {

	private static final String PASSWORD = "teacher-pass-1";
	private static final String WRONG = "wrong-password-1";

	private TestClient clientFrom(String ip) {
		return newClient().withHeader("X-Forwarded-For", ip);
	}

	@Test
	@DisplayName("[accounts/R15-S1] Failures lock the pair, not other IPs")
	void failuresLockThePairNotOtherIps() {
		// given a login pair limit of 2 failures per 15 minutes, a high email limit and IP limit, and two active teachers with passwords
		createTeacher("r15s1-a@example.com", PASSWORD);
		createTeacher("r15s1-b@example.com", PASSWORD);
		TestClient ipOne = clientFrom("203.0.113.111");
		TestClient ipTwo = clientFrom("198.51.100.111");

		// when a client from IP 1 logs in twice with the first teacher's email and a wrong password, and then with that email and the correct password
		var first = ipOne.login("r15s1-a@example.com", WRONG);
		var second = ipOne.login("r15s1-a@example.com", WRONG);
		var third = ipOne.login("r15s1-a@example.com", PASSWORD);
		// and then a client from IP 2 logs in with that email and the correct password, and with the second teacher's email and the correct password from IP 1
		var fourth = ipTwo.login("r15s1-a@example.com", PASSWORD);
		var fifth = ipOne.login("r15s1-b@example.com", PASSWORD);

		// then the first two responses are 401 with code INVALID_CREDENTIALS
		first.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		second.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		// and the third is 429 with code RATE_LIMITED and a Retry-After header between 1 and 900
		third.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		long retryAfter = Long.parseLong(third.header("Retry-After"));
		org.hamcrest.MatcherAssert.assertThat(retryAfter, greaterThanOrEqualTo(1L));
		org.hamcrest.MatcherAssert.assertThat(retryAfter, lessThanOrEqualTo(900L));
		// and the fourth and fifth are 200
		fourth.then().statusCode(200);
		fifth.then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R15-S12] A successful login resets the pair counter")
	void aSuccessfulLoginResetsThePairCounter() {
		// given a login pair limit of 2 failures per 15 minutes, a high email limit and IP limit, and an active teacher with a password
		createTeacher("r15s12@example.com", PASSWORD);
		TestClient client = clientFrom("203.0.113.112");

		// when a client from one IP logs in with a wrong password, then with the correct password, then twice with a wrong password, and then with the correct password
		List<Integer> statuses = List.of(
				client.login("r15s12@example.com", WRONG).statusCode(),
				client.login("r15s12@example.com", PASSWORD).statusCode(),
				client.login("r15s12@example.com", WRONG).statusCode());
		var fourth = client.login("r15s12@example.com", WRONG);
		var fifth = client.login("r15s12@example.com", PASSWORD);

		// then the responses are 401, 200, 401, 401 and 429 with code RATE_LIMITED
		assertEquals(List.of(401, 200, 401), statuses);
		assertEquals(401, fourth.statusCode());
		fifth.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}

	@Test
	@DisplayName("D19: addresses in one IPv6 /64 share the pair counter")
	void addressesInOneIpv6PrefixShareThePairCounter() {
		// given a login pair limit of 2 failures per 15 minutes and an active teacher with a password
		createTeacher("d19-pair@example.com", PASSWORD);

		// when clients from three different addresses in one /64 log in with that email: two wrong passwords, then the correct one
		var first = clientFrom("2001:db8:19:1::1").login("d19-pair@example.com", WRONG);
		var second = clientFrom("2001:db8:19:1::2").login("d19-pair@example.com", WRONG);
		var third = clientFrom("2001:db8:19:1:aaaa:bbbb:cccc:dddd").login("d19-pair@example.com", PASSWORD);

		// then the first two are 401 and the third is 429 with code RATE_LIMITED
		first.then().statusCode(401);
		second.then().statusCode(401);
		third.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}
}
