package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import io.restassured.response.Response;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.accounts.support.SmtpModeTest;
import com.teachdash.jobs.support.JobRows;
import com.teachdash.support.TestClient;

/** R16-S12 and R16-S15: smtp mode with no SMTP host. */
@TestPropertySource(properties = "spring.mail.host=")
class AdminMailedLinksNoHostTest extends SmtpModeTest {

	@Test
	@DisplayName("[accounts/R16-S12] Mail not configured leaves a failed job and no visible link")
	void mailNotConfiguredLeavesAFailedJob() {
		// given smtp mode with MAIL_HOST blank and a logged-in admin
		TestClient admin = loggedInAdmin();
		String email = address("anna.r16s12");

		// when the admin creates a teacher and the worker runs due jobs
		var created = new AtomicReference<Response>();
		tracked(email, () -> created.set(admin.post("/api/admin/teachers", teacherBody(email, "en"))));
		worker.runDue();

		// then the response is 201 with id and mailedTo and no link
		created.get().then().statusCode(201);
		assertProperties(created.get(), "id", "mailedTo");
		// and the teacher exists
		assertEquals(1, jdbc.sql("select count(*) from users where lower(email) = :email")
				.param("email", email).query(Long.class).single());
		// and the job is failed with last_error MailNotConfiguredException and its payload erased
		List<JobRows.Row> jobs = jobsFor(email);
		assertEquals(1, jobs.size());
		assertEquals("failed", jobs.get(0).status());
		assertEquals("MailNotConfiguredException", jobs.get(0).lastError());
		assertEquals(0, jobs.get(0).payload().size());
		// and no mail is sent
		assertEquals(0, sender.calls());
	}

	@Test
	@DisplayName("[accounts/R16-S15] A new reset link recovers a failed mail")
	void aNewResetLinkRecoversAFailedMail() {
		// given smtp mode with MAIL_HOST blank, a logged-in admin and a teacher whose set-password job failed
		TestClient admin = loggedInAdmin();
		String email = address("anna.r16s15");
		tracked(email, () -> admin.post("/api/admin/teachers", teacherBody(email, "en")));
		List<JobRows.Row> firstJobs = jobsFor(email);
		String older = firstJobs.isEmpty() ? "no-link" : linkIn(firstJobs.get(0).payload().path("body").asString());
		worker.runDue();
		UUID teacherId = idOf(email);

		// when the admin requests a reset link for the teacher and the worker runs due jobs
		var resetResponse = new AtomicReference<Response>();
		tracked(email, () -> resetResponse.set(admin.post("/api/admin/users/" + teacherId + "/reset-link")));
		var reset = resetResponse.get();
		worker.runDue();

		// then the response is 202 with mailedTo and no link
		reset.then().statusCode(202);
		assertProperties(reset, "mailedTo");
		reset.then().body("mailedTo", equalTo(email));
		// and a second mail.send job exists for the address
		assertEquals(2, jobsFor(email).size());
		// and the older set-password link is void
		assertNotNull(older);
		assertTrue(older.startsWith(SET_PASSWORD_PREFIX), older);
		setPassword(older, "older-password-1").then().statusCode(410).body("code", equalTo("LINK_INVALID"));
	}
}
