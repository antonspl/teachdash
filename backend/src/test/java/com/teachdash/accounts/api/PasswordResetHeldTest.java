package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.emptyOrNullString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.convention.TestBean;

import com.teachdash.accounts.domain.PasswordResetExecutor;
import com.teachdash.accounts.support.HoldableExecutor;
import com.teachdash.accounts.support.PasswordResetBase;

import io.restassured.response.Response;

/** R18-S11: the answer does not wait for the account work. */
class PasswordResetHeldTest extends PasswordResetBase {

	private static final HoldableExecutor HELD = new HoldableExecutor();

	@TestBean(name = "passwordResetExecutor", methodName = "held")
	PasswordResetExecutor executor;

	static PasswordResetExecutor held() {
		return HELD;
	}

	@BeforeEach
	void holdTheExecutor() {
		HELD.hold();
	}

	@Test
	@DisplayName("[accounts/R18-S11] The answer does not wait for the account work")
	void theAnswerDoesNotWaitForTheAccountWork() {
		// given smtp mode, an active teacher, an unknown address and the executor held by the test
		String known = address("anna.r18s11");
		String unknown = address("bea.r18s11");
		UUID teacherId = createTeacher(known, "old-password-1");
		var visitor = newClient();

		// when a visitor requests a password reset for the teacher and for the unknown address
		Response forKnown = requestReset(visitor, known);
		Response forUnknown = requestReset(visitor, unknown);
		long linksWhileHeld = tokenCount(teacherId);
		int jobsWhileHeld = mailJobs().size();
		HELD.release();
		worker.runDue();

		// then both responses are 202 with an empty body while no link is stored and no mail.send job exists
		forKnown.then().statusCode(202).body(emptyOrNullString());
		forUnknown.then().statusCode(202).body(emptyOrNullString());
		assertEquals(0, linksWhileHeld);
		assertEquals(0, jobsWhileHeld);
		// and after the release the teacher has one new link and one mail job and the unknown address has nothing
		assertEquals(1, tokenCount(teacherId));
		assertEquals(1, jobsFor(known).size());
		assertTrue(jobsFor(unknown).isEmpty());
		assertEquals(1, mailJobs().size());
	}
}
