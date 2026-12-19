package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.emptyOrNullString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.support.SameThreadResetTest;
import com.teachdash.jobs.support.JobRows;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** R18 (S13, S21): an undeliverable address is swallowed with the same answer; a spent shared budget does not stop a self-service reset. */
class PasswordResetSwallowTest extends SameThreadResetTest {

	@Test
	@DisplayName("[accounts/R18-S21] A self-service reset mails although the shared mail budget is spent")
	void aSelfServiceResetMailsAlthoughTheSharedMailBudgetIsSpent() {
		// given smtp mode and an active teacher whose address has used its 5 mails of the hour from admin-issued links
		String email = address("anna.r18s21");
		UUID teacherId = createTeacher(email, "old-password-1");
		TestClient admin = loggedInAdmin();
		for (int i = 0; i < 5; i++) {
			admin.post("/api/admin/users/" + teacherId + "/reset-link").then().statusCode(202);
		}
		worker.runDue();
		assertMailThrottled(admin.post("/api/admin/users/" + teacherId + "/reset-link"));
		long tokensBefore = tokenCount(teacherId);
		int sentBefore = sender.sentTo(email).size();

		// when a visitor requests a password reset for the address and the worker runs due jobs
		int jobsBefore = mailJobs().size();
		Response response = requestReset(newClient(), email);
		List<JobRows.Row> queued = mailJobs();
		worker.runDue();

		// then the response is 202 with an empty body
		response.then().statusCode(202).body(emptyOrNullString());
		// and a new link is stored
		assertEquals(tokensBefore + 1, tokenCount(teacherId));
		// and one reset-password mail is sent
		assertEquals(jobsBefore + 1, queued.size());
		assertEquals(1, queued.stream()
				.filter(row -> "reset-password".equals(row.payload().path("template").asString())).count());
		assertEquals(sentBefore + 1, sender.sentTo(email).size());
		assertTrue(linkOfMail(email, sentBefore).startsWith(SET_PASSWORD_PREFIX));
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
