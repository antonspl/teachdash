package com.teachdash.accounts.domain;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;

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
	@DisplayName("A self-service reset skips the shared mail throttle")
	void aSelfServiceResetSkipsTheSharedThrottle() {
		// given an active teacher
		String email = address("anna.service.unthrottled");
		UUID teacherId = createTeacher(email, "old-password-1");

		// when a mailed reset is requested
		service.requestMailed(email);

		// then the link service was asked to issue the link without the throttle
		verify(links).issueMailedLink(teacherId, teacherId, TokenPurpose.RESET_PASSWORD, false);
	}

	@Test
	@DisplayName("An undeliverable address returns normally and stores no link and no mail job")
	void anUndeliverableAddressReturnsNormally() {
		// given an active teacher whose address is valid but undeliverable
		String email = "\"c,d\"@example.com";
		UUID teacherId = createTeacher(email, "old-password-1");

		// when a mailed reset is requested
		assertDoesNotThrow(() -> service.requestMailed(email));

		// then no link is stored and no mail job exists
		assertEquals(0, tokenCount(teacherId));
		assertTrue(mailJobs().isEmpty());
	}

	@Test
	@DisplayName("An ApiException that is not an undeliverable address propagates")
	void anotherApiExceptionPropagates() {
		// given an active teacher and a link service that refuses with a deactivation conflict
		String email = address("anna.service.propagates");
		createTeacher(email, "old-password-1");
		doThrow(new ApiException(HttpStatus.CONFLICT, "TARGET_ACCOUNT_DEACTIVATED"))
				.when(links).issueMailedLink(any(), any(), any(), anyBoolean());

		// when a mailed reset is requested
		ApiException thrown = assertThrows(ApiException.class, () -> service.requestMailed(email));

		// then the exception reaches the caller
		assertEquals("TARGET_ACCOUNT_DEACTIVATED", thrown.code());
	}
}
