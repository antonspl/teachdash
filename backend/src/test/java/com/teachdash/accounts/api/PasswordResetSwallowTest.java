package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.emptyOrNullString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.support.SameThreadResetTest;

import io.restassured.response.Response;

/** R18 (S12, S13): a throttled or undeliverable address is swallowed with the same answer. */
class PasswordResetSwallowTest extends SameThreadResetTest {

	@Test
	@DisplayName("[accounts/R18-S12] A throttled mail is swallowed")
	void aThrottledMailIsSwallowed() {
		// given smtp mode, an active teacher with a password and an unused link, and an address that used its 5 mails
		String email = address("anna.r18s12");
		UUID teacherId = createTeacher(email, "old-password-1");
		String older = createToken(teacherId, "RESET_PASSWORD", false, teacherId);
		useUpTheThrottle(email);
		worker.runDue();
		int sentBefore = sender.sentTo(email).size();

		// when a visitor requests a password reset for the address and the worker runs due jobs
		Response response = requestReset(newClient(), email);
		worker.runDue();

		// then the response is 202 with an empty body and no new link is stored
		response.then().statusCode(202).body(emptyOrNullString());
		assertEquals(1, tokenCount(teacherId));
		// and the older link still sets the password
		newClient().post("/api/password-links", Map.of("token", older, "password", "older-password-1"))
				.then().statusCode(200);
		// and no new mail is sent
		assertEquals(5, jobsFor(email).size());
		assertEquals(sentBefore, sender.sentTo(email).size());
	}

	@Test
	@DisplayName("[accounts/R18-S13] An undeliverable address is swallowed")
	void anUndeliverableAddressIsSwallowed() {
		// given smtp mode and an active teacher with the email "c,d"@example.com and an unused link
		String email = "\"c,d\"@example.com";
		UUID teacherId = createTeacher(email, "old-password-1");
		String older = createToken(teacherId, "RESET_PASSWORD", false, teacherId);

		// when a visitor requests a password reset for that address and the worker runs due jobs
		Response response = requestReset(newClient(), email);
		worker.runDue();

		// then the response is 202 with an empty body and no new link is stored
		response.then().statusCode(202).body(emptyOrNullString());
		assertEquals(1, tokenCount(teacherId));
		// and the older link is unchanged
		assertEquals(1, jdbc.sql("select count(*) from one_time_tokens where user_id = :id and used_at is null")
				.param("id", teacherId).query(Long.class).single());
		newClient().post("/api/password-links/check", Map.of("token", older)).then().statusCode(204);
		// and no mail.send job exists
		assertTrue(jobsFor(email).isEmpty());
		assertTrue(mailJobs().isEmpty());
	}
}
