package com.teachdash.accounts.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.http.HttpStatus;

import com.teachdash.accounts.support.SameThreadResetTest;
import com.teachdash.common.ApiException;

class PasswordResetServiceTest extends SameThreadResetTest {

	@Autowired
	PasswordResetService service;

	@MockitoSpyBean
	PasswordLinkService links;

	@Test
	@DisplayName("A throttled address returns normally and leaves no new link and no new job")
	void aThrottledAddressReturnsNormally() {
		// given an active teacher whose address used its 5 mails
		String email = address("anna.service.throttled");
		UUID teacherId = createTeacher(email, "old-password-1");
		useUpTheThrottle(email);
		long tokensBefore = tokenCount(teacherId);
		int jobsBefore = jobsFor(email).size();

		// when a mailed reset is requested
		service.requestMailed(email);

		// then no link and no job were added
		assertEquals(tokensBefore, tokenCount(teacherId));
		assertEquals(jobsBefore, jobsFor(email).size());
	}

	@Test
	@DisplayName("An ApiException that is not a throttle or an undeliverable address propagates")
	void anotherApiExceptionPropagates() {
		// given an active teacher and a link service that refuses with a deactivation conflict
		String email = address("anna.service.propagates");
		createTeacher(email, "old-password-1");
		doThrow(new ApiException(HttpStatus.CONFLICT, "TARGET_ACCOUNT_DEACTIVATED"))
				.when(links).issueMailedLink(any(), any(), any());

		// when a mailed reset is requested
		ApiException thrown = assertThrows(ApiException.class, () -> service.requestMailed(email));

		// then the exception reaches the caller
		assertEquals("TARGET_ACCOUNT_DEACTIVATED", thrown.code());
	}
}
