package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.mockingDetails;

import java.time.Duration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.invocation.Invocation;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/**
 * R15. Own context with a low email limit and a high IP limit; every test uses its own emails
 * (the counters survive across tests).
 * R15-S3 needs a limit of 3 and R15-S9 a tiny store, so they have their own contexts: LoginEmailResetTest, LoginEmailFullStoreTest.
 */
@TestPropertySource(properties = {
		"teachdash.rate-limit.login-email.max=2",
		"teachdash.rate-limit.login-email.window=15m",
		"teachdash.rate-limit.login-ip.max=1000000" })
class LoginEmailRateLimitTest extends ApiTest {

	private static final String PASSWORD = "teacher-pass-1";
	private static final String WRONG = "wrong-password-1";

	@MockitoSpyBean
	private PasswordEncoder passwordEncoder;

	private TestClient clientFrom(String ip) {
		return newClient().withHeader("X-Forwarded-For", ip);
	}

	private static void assertRetryAfterBetween(String header, long min, long max) {
		org.hamcrest.MatcherAssert.assertThat(Long.parseLong(header), greaterThanOrEqualTo(min));
		org.hamcrest.MatcherAssert.assertThat(Long.parseLong(header), lessThanOrEqualTo(max));
	}

	@Test
	@DisplayName("[accounts/R15-S1] Failures lock the email, from any IP")
	void failuresLockTheEmailFromAnyIp() {
		// given a login email limit of 2 failures per 15 minutes, a high IP limit, and two active teachers with passwords
		createTeacher("r15s1-a@example.com", PASSWORD);
		createTeacher("r15s1-b@example.com", PASSWORD);
		TestClient ipOne = clientFrom("203.0.113.111");
		TestClient ipTwo = clientFrom("198.51.100.111");

		// when a client from IP 1 logs in twice with the first teacher's email and a wrong password
		var first = ipOne.login("r15s1-a@example.com", WRONG);
		var second = ipOne.login("r15s1-a@example.com", WRONG);
		// and a client from IP 2 logs in with that email and the correct password, and with the second teacher's email and the correct password
		var third = ipTwo.login("r15s1-a@example.com", PASSWORD);
		var fourth = ipTwo.login("r15s1-b@example.com", PASSWORD);

		// then the first two responses are 401 with code INVALID_CREDENTIALS
		first.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		second.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		// and the third is 429 with code RATE_LIMITED and a Retry-After header between 1 and 900
		third.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		assertRetryAfterBetween(third.header("Retry-After"), 1, 900);
		// and the fourth is 200
		fourth.then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R15-S2] An unregistered email gets the same 429")
	void anUnregisteredEmailGetsTheSame429() {
		// given a login email limit of 2 failures per 15 minutes, a high IP limit, and an active teacher with a password
		createTeacher("r15s2@example.com", PASSWORD);
		TestClient client = newClient();

		// when a client logs in three times with the teacher's email and a wrong password, and three times with an email that has no account
		client.login("r15s2@example.com", WRONG);
		client.login("r15s2@example.com", WRONG);
		var registered = client.login("r15s2@example.com", WRONG);
		client.login("r15s2-nobody@example.com", WRONG);
		client.login("r15s2-nobody@example.com", WRONG);
		var unregistered = client.login("r15s2-nobody@example.com", WRONG);

		// then the third response for each email is 429 with code RATE_LIMITED, with the same status, code and a Retry-After header between 1 and 900
		registered.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		unregistered.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		assertRetryAfterBetween(registered.header("Retry-After"), 1, 900);
		assertRetryAfterBetween(unregistered.header("Retry-After"), 1, 900);
	}

	@Test
	@DisplayName("[accounts/R15-S4] A limited attempt does not extend the lock")
	void aLimitedAttemptDoesNotExtendTheLock() {
		// given a login email limit of 2 failures per 15 minutes, a high IP limit, an active teacher with a password, and two failed logins at the start of the window
		createTeacher("r15s4@example.com", PASSWORD);
		TestClient client = newClient();
		client.login("r15s4@example.com", WRONG);
		client.login("r15s4@example.com", WRONG);

		// when a login with the correct password is sent after 10 minutes, and another one after 15 minutes
		testClock().advance(Duration.ofMinutes(10));
		var limited = client.login("r15s4@example.com", PASSWORD);
		testClock().advance(Duration.ofMinutes(5));
		var afterWindow = client.login("r15s4@example.com", PASSWORD);

		// then the first is 429 with code RATE_LIMITED and a Retry-After header between 250 and 300
		limited.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		assertRetryAfterBetween(limited.header("Retry-After"), 250, 300);
		// and the second is 200
		afterWindow.then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R15-S5] A limited attempt runs no password check")
	void aLimitedAttemptRunsNoPasswordCheck() {
		// given a login email limit of 2 failures per 15 minutes, a high IP limit, an active teacher with a password, and two failed logins
		createTeacher("r15s5@example.com", PASSWORD);
		TestClient client = newClient();
		client.login("r15s5@example.com", WRONG);
		client.login("r15s5@example.com", WRONG);
		clearInvocations(passwordEncoder);

		// when someone logs in with the teacher's email and the correct password
		var response = client.login("r15s5@example.com", PASSWORD);

		// then the response is 429 with code RATE_LIMITED
		response.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		// and no password hash check runs
		long hashChecks = mockingDetails(passwordEncoder).getInvocations().stream()
				.map(Invocation::getMethod)
				.filter(method -> method.getName().equals("matches"))
				.count();
		assertEquals(0L, hashChecks);
	}

	@Test
	@DisplayName("[accounts/R15-S6] The email key ignores case and surrounding spaces")
	void theEmailKeyIgnoresCaseAndSurroundingSpaces() {
		// given a login email limit of 2 failures per 15 minutes, a high IP limit, and an active teacher "r15s6@example.com" with a password
		createTeacher("r15s6@example.com", PASSWORD);
		TestClient client = newClient();

		// when someone logs in with a wrong password as "R15S6@Example.com", then as " r15s6@example.com ", and then as "R15S6@example.com" with the correct password
		var first = client.login("R15S6@Example.com", WRONG);
		var second = client.login(" r15s6@example.com ", WRONG);
		var third = client.login("R15S6@example.com", PASSWORD);

		// then the first two responses are 401 and the third is 429 with code RATE_LIMITED
		first.then().statusCode(401);
		second.then().statusCode(401);
		third.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}

	@Test
	@DisplayName("[accounts/R15-S7] A deactivated account's correct password neither counts nor resets")
	void aDeactivatedAccountsCorrectPasswordNeitherCountsNorResets() {
		// given a login email limit of 2 failures per 15 minutes, a high IP limit, and a deactivated teacher with a password
		createUser("TEACHER", "Teacher", "r15s7@example.com", PASSWORD, false);
		TestClient client = newClient();

		// when someone logs in with a wrong password, then three times with the correct password, then with a wrong password twice more
		var wrongFirst = client.login("r15s7@example.com", WRONG);
		var correctOne = client.login("r15s7@example.com", PASSWORD);
		var correctTwo = client.login("r15s7@example.com", PASSWORD);
		var correctThree = client.login("r15s7@example.com", PASSWORD);
		var wrongSecond = client.login("r15s7@example.com", WRONG);
		var wrongThird = client.login("r15s7@example.com", WRONG);

		// then the responses are 401 INVALID_CREDENTIALS, three times 401 ACCOUNT_DEACTIVATED, then 401 INVALID_CREDENTIALS and 429 RATE_LIMITED
		wrongFirst.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		correctOne.then().statusCode(401).body("code", equalTo("ACCOUNT_DEACTIVATED"));
		correctTwo.then().statusCode(401).body("code", equalTo("ACCOUNT_DEACTIVATED"));
		correctThree.then().statusCode(401).body("code", equalTo("ACCOUNT_DEACTIVATED"));
		wrongSecond.then().statusCode(401).body("code", equalTo("INVALID_CREDENTIALS"));
		wrongThird.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}

	@Test
	@DisplayName("[accounts/R15-S8] A locked email gets 429 even for a deactivated account")
	void aLockedEmailGets429EvenForADeactivatedAccount() {
		// given a login email limit of 2 failures per 15 minutes, a high IP limit, and a deactivated teacher with a password who has two failed logins
		createUser("TEACHER", "Teacher", "r15s8@example.com", PASSWORD, false);
		TestClient client = newClient();
		client.login("r15s8@example.com", WRONG);
		client.login("r15s8@example.com", WRONG);

		// when someone logs in with the teacher's email and the correct password
		var response = client.login("r15s8@example.com", PASSWORD);

		// then the response is 429 with code RATE_LIMITED, not ACCOUNT_DEACTIVATED
		response.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}
}
