package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.emptyOrNullString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.accounts.support.PasswordResetBase;

import io.restassured.response.Response;

/** R18-S10: in response mode the link is returned for an active account only. */
@TestPropertySource(properties = "teachdash.mail.delivery=response")
class PasswordResetResponseModeTest extends PasswordResetBase {

	@Test
	@DisplayName("[accounts/R18-S10] Response mode returns the link for an active account only")
	void responseModeReturnsTheLinkForAnActiveAccountOnly() {
		// given response mode, an active teacher with a password, a deactivated teacher and an unknown address
		String active = address("anna.r18s10");
		String deactivated = address("bea.r18s10");
		String unknown = address("cora.r18s10");
		createTeacher(active, "old-password-1");
		UUID deactivatedId = createUser("TEACHER", "Bea", deactivated, null, false);
		var visitor = newClient();

		// when a visitor requests a password reset for the three addresses and the returned link is used
		Response forActive = requestReset(visitor, active);
		Response forDeactivated = requestReset(visitor, deactivated);
		Response forUnknown = requestReset(visitor, unknown);
		String link = forActive.path("link");
		Response used = setPassword(link == null ? "no-link" : link, "reset-password-1");

		// then the response for the active teacher is 202 with exactly the property link
		forActive.then().statusCode(202);
		assertProperties(forActive, "link");
		// and the link sets a password
		used.then().statusCode(200);
		newClient().login(active, "reset-password-1").then().statusCode(200);
		// and the other two are 202 with an empty body and no link is stored for them
		forDeactivated.then().statusCode(202).body(emptyOrNullString());
		forUnknown.then().statusCode(202).body(emptyOrNullString());
		assertEquals(0, tokenCount(deactivatedId));
		// and no mail.send job exists for any of the three
		assertTrue(mailJobs().isEmpty());
		assertEquals(0, sender.calls());
	}
}
