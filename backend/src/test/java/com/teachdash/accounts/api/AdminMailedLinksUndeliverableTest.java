package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.support.SmtpModeTest;
import com.teachdash.support.TestClient;

/** R16-S16: an address the mail queue cannot take stores nothing. */
class AdminMailedLinksUndeliverableTest extends SmtpModeTest {

	private static String quotedAddress(String name) {
		return "\"a,b." + name + "." + UUID.randomUUID().toString().substring(0, 8) + "\"@example.com";
	}

	@Test
	@DisplayName("[accounts/R16-S16] An address the mail queue cannot take stores nothing")
	void anAddressTheMailQueueCannotTakeStoresNothing() {
		// given smtp mode, a logged-in admin, a quoted-local-part address for the create request, a deactivated teacher
		// who never set a password and a teacher with a password and an older link (each with such an address of its
		// own, as the email is unique)
		TestClient admin = loggedInAdmin();
		UUID adminId = idOf("admin@example.com");
		String newEmail = quotedAddress("new");
		String inactiveEmail = quotedAddress("inactive");
		String activeEmail = quotedAddress("active");
		UUID inactiveId = createUser("TEACHER", "Teacher", inactiveEmail, null, false);
		UUID activeId = createTeacher(activeEmail, "teacher-password-1");
		String older = createToken(activeId, "RESET_PASSWORD", false, adminId);
		long usersBefore = countRows("users");
		long jobsBefore = mailJobs().size();

		// when the admin creates a teacher, reactivates the first account and requests a reset link for the second
		var created = admin.post("/api/admin/teachers", teacherBody(newEmail, "en"));
		var reactivated = admin.post("/api/admin/teachers/" + inactiveId + "/reactivate");
		var reset = admin.post("/api/admin/users/" + activeId + "/reset-link");
		worker.runDue();

		// then all three responses are 422 with code EMAIL_NOT_DELIVERABLE
		created.then().statusCode(422).body("code", equalTo("EMAIL_NOT_DELIVERABLE"));
		reactivated.then().statusCode(422).body("code", equalTo("EMAIL_NOT_DELIVERABLE"));
		reset.then().statusCode(422).body("code", equalTo("EMAIL_NOT_DELIVERABLE"));
		// and no account is created
		assertEquals(usersBefore, countRows("users"));
		assertEquals(0, jdbc.sql("select count(*) from users where lower(email) = lower(:email)")
				.param("email", newEmail).query(Long.class).single());
		// and the first teacher is still deactivated with no link stored
		assertFalse(isActive(inactiveEmail));
		assertEquals(0, tokenCount(inactiveId));
		// and the second keeps its older link and no link is stored
		assertEquals(1, tokenCount(activeId));
		newClient().post("/api/password-links", Map.of("token", older, "password", "older-password-1"))
				.then().statusCode(200);
		// and no mail.send job exists
		assertEquals(jobsBefore, mailJobs().size());
		assertEquals(0, sender.calls());
	}
}
