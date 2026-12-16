package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.TestClient;

/** R31-S8, S9, S10, S11, S13. Own context with an IP limit of 2 and a high user limit. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-change-ip.max=2",
		"teachdash.rate-limit.password-change-ip.window=10m",
		"teachdash.rate-limit.password-change-user.max=1000000" })
class PasswordChangeIpLimitTest extends PasswordLimitTestSupport {

	@Test
	@DisplayName("[accounts/R31-S8] The IP limit is per IP and per endpoint")
	void theIpLimitIsPerIpAndPerEndpoint() {
		// given a password change IP limit of 2 attempts per 10 minutes, a high user limit, a logged-in teacher, and a client from IP 1 that has used up the limit
		createTeacher("r31s8@example.com", PASSWORD);
		TestClient teacher = loggedInAs("r31s8@example.com");
		TestClient ipOne = from(teacher, "203.0.113.108");
		change(ipOne, WRONG);
		change(ipOne, WRONG);

		// when the teacher changes the password with a wrong current password from IP 2, and a client from IP 1 logs in with the correct password
		var fromIpTwo = change(from(teacher, "198.51.100.108"), WRONG);
		var changeFromIpOne = change(ipOne, WRONG);
		var loginFromIpOne = newClient().withHeader("X-Forwarded-For", "203.0.113.108")
				.login("r31s8@example.com", PASSWORD);

		// then the change from IP 2 is 400 with code WRONG_PASSWORD
		assertWrongPassword(fromIpTwo);
		// and the login from IP 1 is not 429
		loginFromIpOne.then().statusCode(not(429));
		// and the change from IP 1 is 429 (the limit applies, so the checks above are not vacuous)
		assertRateLimited(changeFromIpOne);
	}

	@Test
	@DisplayName("[accounts/R31-S9] The IP limit resets after the window")
	void theIpLimitResetsAfterTheWindow() {
		// given a password change IP limit of 2 attempts per 10 minutes, a high user limit, a logged-in teacher, and a client that has used up the limit
		createTeacher("r31s9@example.com", PASSWORD);
		TestClient client = from(loggedInAs("r31s9@example.com"), "203.0.113.109");
		change(client, WRONG);
		change(client, WRONG);

		// when the client changes the password before the window ends, then 10 minutes pass and the client changes it again, both with the correct current password
		var beforeWindowEnds = change(client, PASSWORD);
		testClock().advance(Duration.ofMinutes(10));
		var afterWindow = change(client, PASSWORD);

		// then the first response is 429 with code RATE_LIMITED and the second is 204
		assertRateLimited(beforeWindowEnds);
		afterWindow.then().statusCode(204);
	}

	@Test
	@DisplayName("[accounts/R31-S10] An IPv6 client is limited by its /64 prefix")
	void anIpv6ClientIsLimitedByItsPrefix() {
		// given a password change IP limit of 2 attempts per 10 minutes, a high user limit, and a logged-in teacher
		createTeacher("r31s10@example.com", PASSWORD);
		TestClient teacher = loggedInAs("r31s10@example.com");

		// when a client changes the password with a wrong current password twice from one IPv6 address
		var first = change(from(teacher, "2001:db8:31:1::1"), WRONG);
		var second = change(from(teacher, "2001:db8:31:1::1"), WRONG);
		// and then from another address in the same /64, and then from an address in a different /64
		var third = change(from(teacher, "2001:db8:31:1:aaaa:bbbb:cccc:dddd"), WRONG);
		var fourth = change(from(teacher, "2001:db8:31:2::1"), WRONG);

		// then the first two responses are 400, the third is 429 with code RATE_LIMITED, and the fourth is 400
		assertWrongPassword(first);
		assertWrongPassword(second);
		assertRateLimited(third);
		assertWrongPassword(fourth);
	}

	@Test
	@DisplayName("[accounts/R31-S11] A limited request still gets 429 without a session, a CSRF token or a valid body")
	void aLimitedRequestStillGets429WithoutASessionACsrfTokenOrAValidBody() {
		// given a password change IP limit of 2 attempts per 10 minutes, and a client that has used up the limit
		createTeacher("r31s11@example.com", PASSWORD);
		TestClient teacher = loggedInAs("r31s11@example.com");
		TestClient client = from(teacher, "203.0.113.111");
		change(client, WRONG);
		change(client, WRONG);

		// when the client sends a change without a session, one without a CSRF token, and one with an empty body
		var withoutSession = newClient().withHeader("X-Forwarded-For", "203.0.113.111")
				.post("/api/me/password", Map.of("currentPassword", WRONG, "newPassword", NEW_PASSWORD));
		var withoutCsrf = change(from(teacher, "203.0.113.111").withoutCsrfHeader(), WRONG);
		var emptyBody = client.post("/api/me/password", Map.of());

		// then all three responses are 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		assertRateLimited(withoutSession, 1, 600);
		assertRateLimited(withoutCsrf, 1, 600);
		assertRateLimited(emptyBody, 1, 600);
	}

	@Test
	@DisplayName("[accounts/R31-S13] A change over the IP limit changes nothing")
	void aChangeOverTheIpLimitChangesNothing() {
		// given a password change IP limit of 2 attempts per 10 minutes, a high user limit, a logged-in teacher with an unused reset link and a second session, and a client that has used up the limit
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID teacherId = createTeacher("r31s13@example.com", PASSWORD);
		createToken(teacherId, "RESET_PASSWORD", false, adminId);
		TestClient teacher = loggedInAs("r31s13@example.com");
		TestClient secondSession = loggedInAs("r31s13@example.com");
		String firstSessionId = teacher.cookie("SESSION");
		String secondSessionId = secondSession.cookie("SESSION");
		TestClient client = from(teacher, "203.0.113.113");
		change(client, WRONG);
		change(client, WRONG);

		// when the client changes the password with the correct current password
		var response = change(client, PASSWORD);

		// then the response is 429 with code RATE_LIMITED
		assertRateLimited(response);
		// and the old password still works
		newClient().login("r31s13@example.com", PASSWORD).then().statusCode(200);
		// and both sessions stay valid with the same session ids
		teacher.get("/api/me").then().statusCode(200);
		secondSession.get("/api/me").then().statusCode(200);
		assertEquals(firstSessionId, teacher.cookie("SESSION"));
		assertEquals(secondSessionId, secondSession.cookie("SESSION"));
		// and the link is still unused
		assertNull(jdbc.sql("select used_at from one_time_tokens where user_id = :id")
				.param("id", teacherId).query((rs, i) -> rs.getTimestamp("used_at")).single());
	}
}
