package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.emptyOrNullString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.support.SameThreadResetTest;
import com.teachdash.mail.support.MailLogCapture;

import io.restassured.response.Response;

/** R18 (S14-S17): bad input, CSRF and the logs. */
class PasswordResetInputTest extends SameThreadResetTest {

	@Test
	@DisplayName("[accounts/R18-S14] A malformed or blank email gets 400 VALIDATION_FAILED")
	void aMalformedOrBlankEmailGets400() {
		// given a visitor with a CSRF token
		var visitor = newClient();

		// when the visitor requests a password reset with the email "not-an-email" and with a blank email
		Response malformed = requestReset(visitor, "not-an-email");
		Response blank = requestReset(visitor, "   ");
		worker.runDue();

		// then both responses are 400 with code VALIDATION_FAILED and an errors list naming email
		malformed.then().statusCode(400).body("code", equalTo("VALIDATION_FAILED"))
				.body("errors.field", hasItem("email"));
		blank.then().statusCode(400).body("code", equalTo("VALIDATION_FAILED"))
				.body("errors.field", hasItem("email"));
		// and nothing is stored and no mail is sent
		assertEquals(0, countRows("one_time_tokens"));
		assertTrue(mailJobs().isEmpty());
		assertEquals(0, sender.calls());
	}

	@Test
	@DisplayName("[accounts/R18-S17] A missing body gets 400 MALFORMED_REQUEST")
	void aMissingBodyGets400() {
		// given a visitor with a CSRF token
		var visitor = newClient();

		// when the visitor requests a password reset with no body
		Response response = visitor.post(RESETS);
		worker.runDue();

		// then the response is 400 with code MALFORMED_REQUEST
		response.then().statusCode(400).body("code", equalTo("MALFORMED_REQUEST"));
		// and nothing is stored and no mail is sent
		assertEquals(0, countRows("one_time_tokens"));
		assertTrue(mailJobs().isEmpty());
		assertEquals(0, sender.calls());
	}

	@Test
	@DisplayName("[accounts/R18-S15] No session is needed but the CSRF token is")
	void noSessionIsNeededButTheCsrfTokenIs() {
		// given smtp mode and an active teacher with a password and no session
		String email = address("anna.r18s15");
		UUID teacherId = createTeacher(email, "old-password-1");

		// when a client requests a password reset without a CSRF token, and then with one
		Response without = requestReset(newClient().withoutCsrfHeader(), email);
		long storedAfterFirst = tokenCount(teacherId);
		int jobsAfterFirst = mailJobs().size();
		Response with = requestReset(newClient(), email);

		// then the first response is 403 with code CSRF_INVALID and nothing is stored
		without.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		assertEquals(0, storedAfterFirst);
		assertEquals(0, jobsAfterFirst);
		// and the second is 202
		with.then().statusCode(202).body(emptyOrNullString());
	}

	@Test
	@DisplayName("[accounts/R18-S16] The address, link and token stay out of the logs")
	void theAddressLinkAndTokenStayOutOfTheLogs() {
		try (MailLogCapture logs = new MailLogCapture()) {
			// given smtp mode, an active teacher with a password, an unknown address, a malformed address and the log
			String known = address("anna.r18s16");
			String unknown = address("bea.r18s16");
			String malformed = "not-an-email.r18s16";
			createTeacher(known, "old-password-1");
			var visitor = newClient();

			// when a visitor requests a password reset for the three addresses and the worker runs due jobs
			requestReset(visitor, known);
			requestReset(visitor, unknown);
			requestReset(visitor, malformed);
			worker.runDue();
			String link = linkOfMail(known, 0);

			// then the captured log output holds none of the three addresses, the mailed link or its token
			assertTrue(link.startsWith(SET_PASSWORD_PREFIX), link);
			String output = String.join("\n", logs.allMessages()).toLowerCase();
			List.of(known, unknown, malformed, link, tokenFrom(link)).forEach(secret -> assertFalse(
					output.contains(secret.toLowerCase()), "the log holds a secret of the request"));
		}
	}
}
