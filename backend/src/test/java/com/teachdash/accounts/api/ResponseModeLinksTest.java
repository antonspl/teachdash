package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.mail.support.MailTest;
import com.teachdash.support.TestClient;

/** accounts R17-S1: the test profile runs in response mode. */
class ResponseModeLinksTest extends MailTest {

	@Test
	@DisplayName("[accounts/R17-S1] Response mode returns the links and mails nothing")
	void responseModeReturnsTheLinksAndMailsNothing() {
		// given response mode and a logged-in admin, and a deactivated teacher with no password and a teacher with a password
		TestClient admin = loggedInAdmin();
		String newEmail = address("anna.r17s1");
		String reactivatedEmail = address("bea.r17s1");
		String resetEmail = address("cora.r17s1");
		UUID deactivated = createUser("TEACHER", "Bea", reactivatedEmail, null, false);
		UUID withPassword = createUser("TEACHER", "Cora", resetEmail, "old-password-1", true);

		// when the admin creates a teacher, reactivates the deactivated teacher and requests a reset link, and the worker runs due jobs
		var created = admin.post("/api/admin/teachers",
				Map.of("name", "Anna", "email", newEmail, "timeZone", "UTC", "nativeLanguage", "en"));
		var reactivated = admin.post("/api/admin/teachers/" + deactivated + "/reactivate");
		var reset = admin.post("/api/admin/users/" + withPassword + "/reset-link");
		worker.runDue();

		// then creation is 201 with id and setPasswordLink and no mailedTo
		created.then().statusCode(201)
				.body("id", notNullValue())
				.body("setPasswordLink", startsWith(APP_BASE_URL + "/set-password#token="))
				.body("mailedTo", nullValue());
		// and reactivation is 200 with setPasswordLink and no mailedTo
		reactivated.then().statusCode(200)
				.body("setPasswordLink", startsWith(APP_BASE_URL + "/set-password#token="))
				.body("mailedTo", nullValue());
		// and the reset is 201 with link and no mailedTo
		reset.then().statusCode(201)
				.body("link", startsWith(APP_BASE_URL + "/set-password#token="))
				.body("mailedTo", nullValue());
		// and no mail is sent and no mail.send job exists
		assertTrue(sender.sent().isEmpty(), sender.sent().toString());
		assertEquals(0, mailJobs().size());
	}
}
