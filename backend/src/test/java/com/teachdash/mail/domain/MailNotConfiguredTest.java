package com.teachdash.mail.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.jobs.support.JobRows;
import com.teachdash.mail.support.MailTest;

/** mail R1-S2: no SMTP host is set. */
@TestPropertySource(properties = "spring.mail.host=")
class MailNotConfiguredTest extends MailTest {

	@Test
	@DisplayName("[mail/R1-S2] Not configured: enqueue succeeds and the job fails at once without a retry")
	void notConfiguredFailsAtOnce() {
		// given
		String to = address("anna");
		String callersEmail = address("caller");

		// when
		tracked(to, () -> transaction.executeWithoutResult(status -> {
			mailService.enqueue(to, "test-hello", MailLocale.EN, Map.of("name", "Anna"));
			createUser("TEACHER", "Caller", callersEmail, null, true);
		}));
		worker.runDue();
		testClock().advance(Duration.ofDays(1));
		worker.runDue();

		// then
		assertEquals(1, countRows("users"));
		List<JobRows.Row> jobs = jobsFor(to);
		assertEquals(1, jobs.size());
		JobRows.Row job = jobs.get(0);
		assertEquals("failed", job.status());
		assertEquals(1, job.attempts());
		assertEquals("MailNotConfiguredException", job.lastError());
		assertNotNull(job.finishedAt());
		assertEquals(0, sender.calls());
		assertTrue(sender.sent().isEmpty());
	}
}
