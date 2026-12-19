package com.teachdash.accounts.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.accounts.support.SameThreadResetTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** R18-S12: public reset requests do not use the mail slots of the address. Own context with an address limit of 3. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.password-reset-ip.max=1000000",
		"teachdash.rate-limit.password-reset-ip.window=10m",
		"teachdash.rate-limit.password-reset-email.max=3",
		"teachdash.rate-limit.password-reset-email.window=1h" })
class PasswordResetMailBudgetTest extends SameThreadResetTest {

	@Test
	@DisplayName("[accounts/R18-S12] Public requests do not use the admin's mail slots")
	void publicRequestsDoNotUseTheAdminsMailSlots() {
		// given smtp mode, an active teacher with a password, 3 visitor resets (the address limit) and the worker run
		String email = address("anna.r18s12");
		UUID teacherId = createTeacher(email, "old-password-1");
		for (int i = 0; i < 3; i++) {
			requestReset(fromIp("203.0.113." + (180 + i)), email).then().statusCode(202);
		}
		worker.runDue();
		assertEquals(3, sender.sentTo(email).size());
		TestClient admin = loggedInAdmin();

		// when the admin requests a reset link for the teacher five times, then a sixth time
		int jobsBefore = mailJobs().size();
		Response[] accepted = new Response[5];
		int[] jobsAfter = new int[5];
		for (int i = 0; i < 5; i++) {
			accepted[i] = admin.post("/api/admin/users/" + teacherId + "/reset-link");
			jobsAfter[i] = mailJobs().size();
		}
		Response sixth = admin.post("/api/admin/users/" + teacherId + "/reset-link");

		// then the five requests are 202 with mailedTo, each with one mail job
		for (int i = 0; i < 5; i++) {
			accepted[i].then().statusCode(202);
			assertProperties(accepted[i], "mailedTo");
			assertEquals(jobsBefore + i + 1, jobsAfter[i]);
		}
		// and the sixth is 429 with code RATE_LIMITED
		assertMailThrottled(sixth);
		assertEquals(jobsBefore + 5, mailJobs().size());
	}
}
