package com.teachdash.accounts.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.accounts.domain.AccountService;
import com.teachdash.common.ApiException;

/** R31-S4. Own context with a user limit of 1; the service is called directly because the session filter hides the case over HTTP. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-change-user.max=1",
		"teachdash.rate-limit.password-change-user.window=15m",
		"teachdash.rate-limit.password-change-ip.max=1000000" })
class PasswordChangeSlotReleaseTest extends PasswordLimitTestSupport {

	@Autowired
	private AccountService accountService;

	@Test
	@DisplayName("[accounts/R31-S4] A change with an outdated session version gives the slot back")
	void aChangeWithAnOutdatedSessionVersionGivesTheSlotBack() {
		// given a password change user limit of 1 failed check per 15 minutes, a high IP limit, and a teacher whose session version was raised after the session's check
		UUID teacher = createTeacher("r31s4@example.com", PASSWORD);
		int olderVersion = jdbc.sql("select session_version from users where id = :id")
				.param("id", teacher).query(Integer.class).single();
		jdbc.sql("update users set session_version = session_version + 1 where id = :id")
				.param("id", teacher).update();

		// when changePassword runs with the correct current password and the older session version
		ApiException outdated = assertThrows(ApiException.class,
				() -> accountService.changePassword(teacher, PASSWORD, NEW_PASSWORD, olderVersion));
		// and then with a wrong current password and the current version
		ApiException wrong = assertThrows(ApiException.class,
				() -> accountService.changePassword(teacher, WRONG, NEW_PASSWORD, olderVersion + 1));
		// and then with the correct current password and the current version
		ApiException limited = assertThrows(ApiException.class,
				() -> accountService.changePassword(teacher, PASSWORD, NEW_PASSWORD, olderVersion + 1));

		// then the first call fails with 401 and leaves the user counter unchanged
		assertEquals(HttpStatus.UNAUTHORIZED, outdated.status());
		// and the second fails with 400 WRONG_PASSWORD (so the slot of the first was released)
		assertEquals(HttpStatus.BAD_REQUEST, wrong.status());
		assertEquals("WRONG_PASSWORD", wrong.code());
		// and the third fails with 429 RATE_LIMITED
		assertEquals(HttpStatus.TOO_MANY_REQUESTS, limited.status());
		assertEquals("RATE_LIMITED", limited.code());
	}
}
