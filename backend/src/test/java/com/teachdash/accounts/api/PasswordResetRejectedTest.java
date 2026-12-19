package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.emptyOrNullString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.UUID;
import java.util.concurrent.RejectedExecutionException;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.convention.TestBean;

import com.teachdash.accounts.domain.PasswordResetExecutor;
import com.teachdash.accounts.support.PasswordResetBase;

import io.restassured.response.Response;

/** R18-S18: a task the executor rejects is dropped with the same answer. */
class PasswordResetRejectedTest extends PasswordResetBase {

	@TestBean(name = "passwordResetExecutor", methodName = "rejecting")
	PasswordResetExecutor executor;

	static PasswordResetExecutor rejecting() {
		return task -> {
			throw new RejectedExecutionException("rejected by the test");
		};
	}

	@Test
	@DisplayName("[accounts/R18-S18] A rejected background task is dropped with the same answer")
	void aRejectedBackgroundTaskIsDroppedWithTheSameAnswer() {
		// given smtp mode, an active teacher with a password and an executor that rejects every task
		String known = address("anna.r18s18");
		String unknown = address("bea.r18s18");
		UUID teacherId = createTeacher(known, "old-password-1");
		var visitor = newClient();

		// when a visitor requests a password reset for the teacher and for an unknown address, and the worker runs
		Response forKnown = requestReset(visitor, known);
		Response forUnknown = requestReset(visitor, unknown);
		worker.runDue();

		// then the response is 202 with an empty body and the same headers as for an unknown address
		forKnown.then().statusCode(202).body(emptyOrNullString());
		forUnknown.then().statusCode(202).body(emptyOrNullString());
		assertEquals(headersWithoutDate(forUnknown), headersWithoutDate(forKnown));
		// and no link is stored and no mail.send job exists
		assertEquals(0, tokenCount(teacherId));
		assertTrue(mailJobs().isEmpty());
	}
}
