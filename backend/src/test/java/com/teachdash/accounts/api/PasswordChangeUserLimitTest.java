package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Duration;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.invocation.Invocation;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import com.teachdash.support.TestClient;

import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.mockingDetails;

/** R31-S1, S2, S3, S5, S6, S17. Own context with a low user limit and a high IP limit. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-change-user.max=2",
		"teachdash.rate-limit.password-change-user.window=15m",
		"teachdash.rate-limit.password-change-ip.max=1000000" })
class PasswordChangeUserLimitTest extends PasswordLimitTestSupport {

	@MockitoSpyBean
	private PasswordEncoder passwordEncoder;

	@Test
	@DisplayName("[accounts/R31-S1] Failed checks over the user limit are rejected")
	void failedChecksOverTheUserLimitAreRejected() {
		// given a password change user limit of 2 failed checks per 15 minutes, a high IP limit, and a logged-in teacher
		createTeacher("r31s1@example.com", PASSWORD);
		TestClient teacher = loggedInAs("r31s1@example.com");
		String sessionBefore = teacher.cookie("SESSION");

		// when the teacher changes the password twice with a wrong current password, and then with the correct current password
		var first = change(teacher, WRONG);
		var second = change(teacher, WRONG);
		var third = change(teacher, PASSWORD);

		// then the first two responses are 400 with code WRONG_PASSWORD
		assertWrongPassword(first);
		assertWrongPassword(second);
		// and the third is 429 with code RATE_LIMITED and a Retry-After header between 1 and 900
		assertRateLimited(third, 1, 900);
		// and the old password still works, and the session id is unchanged
		newClient().login("r31s1@example.com", PASSWORD).then().statusCode(200);
		assertEquals(sessionBefore, teacher.cookie("SESSION"));
	}

	@Test
	@DisplayName("[accounts/R31-S2] A successful change resets the user counter")
	void aSuccessfulChangeResetsTheUserCounter() {
		// given a password change user limit of 2 failed checks per 15 minutes, a high IP limit, and a logged-in teacher
		createTeacher("r31s2@example.com", PASSWORD);
		TestClient teacher = loggedInAs("r31s2@example.com");

		// when the teacher changes the password with a wrong current password, then with the correct current password
		var first = change(teacher, WRONG);
		var second = change(teacher, PASSWORD);
		// and then twice with a wrong current password (the new password is the current one), and then with the new password as the correct current password
		var third = change(teacher, WRONG);
		var fourth = change(teacher, WRONG);
		var fifth = change(teacher, NEW_PASSWORD);

		// then the responses are 400, 204, 400 and 400, and then 429 with code RATE_LIMITED
		assertWrongPassword(first);
		second.then().statusCode(204);
		assertWrongPassword(third);
		assertWrongPassword(fourth);
		assertRateLimited(fifth);
	}

	@Test
	@DisplayName("[accounts/R31-S3] A rejected request does not count against the user")
	void aRejectedRequestDoesNotCountAgainstTheUser() {
		// given a password change user limit of 2 failed checks per 15 minutes, a high IP limit, and a logged-in teacher
		createTeacher("r31s3@example.com", PASSWORD);
		TestClient teacher = loggedInAs("r31s3@example.com");

		// when the teacher sends a change without a CSRF token, then one with a new password that is too short
		var withoutCsrf = change(teacher.snapshot().withoutCsrfHeader(), WRONG);
		var tooShort = teacher.post("/api/me/password", Map.of("currentPassword", WRONG, "newPassword", "short"));
		// and then one with a wrong current password, and then one with the correct current password
		var wrong = change(teacher, WRONG);
		var correct = change(teacher, PASSWORD);

		// then the responses are 403, 400 with a field error for newPassword, 400 with code WRONG_PASSWORD, and 204
		withoutCsrf.then().statusCode(403);
		tooShort.then().statusCode(400).body("errors[0].field", equalTo("newPassword"));
		assertWrongPassword(wrong);
		correct.then().statusCode(204);
	}

	@Test
	@DisplayName("[accounts/R31-S5] The user limit does not affect another user")
	void theUserLimitDoesNotAffectAnotherUser() {
		// given a password change user limit of 2 failed checks per 15 minutes, a high IP limit, and two logged-in teachers, the first of whom has used up the limit
		createTeacher("r31s5-a@example.com", PASSWORD);
		createTeacher("r31s5-b@example.com", PASSWORD);
		TestClient first = loggedInAs("r31s5-a@example.com");
		TestClient second = loggedInAs("r31s5-b@example.com");
		change(first, WRONG);
		change(first, WRONG);

		// when the second teacher changes the password with a wrong current password, and then with the correct one
		var wrong = change(second, WRONG);
		var correct = change(second, PASSWORD);
		var firstAgain = change(first, PASSWORD);

		// then the responses are 400 with code WRONG_PASSWORD and 204
		assertWrongPassword(wrong);
		correct.then().statusCode(204);
		// and the first teacher is still limited (the limit applies, so the checks above are not vacuous)
		assertRateLimited(firstAgain);
	}

	@Test
	@DisplayName("[accounts/R31-S6] A limited change runs no password check")
	void aLimitedChangeRunsNoPasswordCheck() {
		// given a password change user limit of 2 failed checks per 15 minutes, a high IP limit, and a logged-in teacher who has used up the limit
		createTeacher("r31s6@example.com", PASSWORD);
		TestClient teacher = loggedInAs("r31s6@example.com");
		change(teacher, WRONG);
		change(teacher, WRONG);
		clearInvocations(passwordEncoder);

		// when the teacher changes the password with the correct current password
		var response = change(teacher, PASSWORD);

		// then the response is 429 with code RATE_LIMITED
		assertRateLimited(response);
		// and no password hash check runs
		long hashChecks = mockingDetails(passwordEncoder).getInvocations().stream()
				.map(Invocation::getMethod)
				.filter(method -> method.getName().equals("matches"))
				.count();
		assertEquals(0L, hashChecks);
	}

	@Test
	@DisplayName("[accounts/R31-S17] The user limit resets after the window")
	void theUserLimitResetsAfterTheWindow() {
		// given a password change user limit of 2 failed checks per 15 minutes, a high IP limit, a logged-in teacher, and two failed checks
		createTeacher("r31s17@example.com", PASSWORD);
		TestClient teacher = loggedInAs("r31s17@example.com");
		change(teacher, WRONG);
		change(teacher, WRONG);

		// when the teacher changes the password with the correct current password before the window ends, then 15 minutes pass and the teacher changes it again with the correct current password
		var beforeWindowEnds = change(teacher, PASSWORD);
		testClock().advance(Duration.ofMinutes(15));
		var afterWindow = change(teacher, PASSWORD);

		// then the first response is 429 with code RATE_LIMITED and the second is 204
		assertRateLimited(beforeWindowEnds);
		afterWindow.then().statusCode(204);
	}
}
