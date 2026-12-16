package com.teachdash.mail.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.IllegalTransactionStateException;

import com.teachdash.jobs.support.JobRows;
import com.teachdash.mail.support.MailTest;

import tools.jackson.databind.JsonNode;

/** mail R2-S1 to R2-S4 and R2-S6: the mail as a queue job, with the recording sender. */
class MailQueueTest extends MailTest {

	@Test
	@DisplayName("[mail/R2-S1] A commit leaves one mail.send job and a rollback leaves none and sends nothing")
	void commitLeavesOneJobAndRollbackNone() {
		// given
		String committed = address("committed");
		String rolledBack = address("rolledback");

		// when
		enqueueHello(committed);
		transaction.executeWithoutResult(status -> {
			mailService.enqueue(rolledBack, "test-hello", MailLocale.EN, Map.of("name", "Ben"));
			status.setRollbackOnly();
		});

		// then
		List<JobRows.Row> before = mailJobs();
		assertEquals(1, before.size());
		assertEquals("queued", before.get(0).status());
		assertEquals(committed, before.get(0).payload().path("to").asString());
		assertEquals(0, jobsFor(rolledBack).size());

		// when
		worker.runDue();

		// then
		List<JobRows.Row> after = mailJobs();
		assertEquals(1, after.size());
		assertEquals("done", after.get(0).status());
		assertEquals(0, jobsFor(rolledBack).size());
		assertEquals(1, sender.sent().size());
		assertEquals(committed, sender.sent().get(0).to());
	}

	@Test
	@DisplayName("[mail/R2-S2] Enqueue outside a transaction is refused")
	void enqueueOutsideTransactionIsRefused() {
		// given
		String to = address("anna");

		// when
		assertThrows(IllegalTransactionStateException.class,
				() -> mailService.enqueue(to, "test-hello", MailLocale.EN, Map.of("name", "Anna")));
		for (int i = 0; i < 5; i++) {
			enqueueHello(to);
		}

		// then
		assertEquals(5, jobsFor(to).size());
		assertEquals(5, mailJobs().size());
	}

	@Test
	@DisplayName("[mail/R2-S3] A temporary failure is retried by the queue and the mail is sent later")
	void temporaryFailureIsRetried() {
		// given
		String recovers = address("recovers");
		String neverWorks = address("neverworks");
		String secretText = "smtp said secret-text-for-" + recovers;
		sender.failTemporarily(recovers, 1);
		sender.failureText(recovers, secretText);
		sender.failTemporarily(neverWorks);
		enqueueHello(recovers);
		enqueueHello(neverWorks);
		Instant start = Instant.now(clock);

		// when
		worker.runDue();

		// then
		List<JobRows.Row> firstRun = jobsFor(recovers);
		assertEquals(1, firstRun.size());
		JobRows.Row queued = firstRun.get(0);
		assertEquals("queued", queued.status());
		assertEquals(1, queued.attempts());
		assertEquals(JobRows.micros(start.plusSeconds(30)), queued.runAt());
		assertNotNull(queued.lastError());
		assertTrue(queued.lastError().endsWith("Exception"), queued.lastError());
		assertFalse(queued.lastError().contains("secret"), queued.lastError());
		assertEquals(0, sender.sentTo(recovers).size());

		// when
		testClock().advance(Duration.ofSeconds(30));
		worker.runDue();

		// then
		JobRows.Row done = jobsFor(recovers).get(0);
		assertEquals("done", done.status());
		assertEquals(1, sender.sentTo(recovers).size());
		assertEquals(2, sender.callsTo(recovers));

		// when
		for (int i = 0; i < 10 && !"failed".equals(jobsFor(neverWorks).get(0).status()); i++) {
			testClock().advance(Duration.ofHours(1));
			worker.runDue();
		}

		// then
		JobRows.Row failed = jobsFor(neverWorks).get(0);
		assertEquals("failed", failed.status());
		assertEquals(5, failed.attempts());
		assertEquals(5, sender.callsTo(neverWorks));
		assertNotEquals("MailRejectedException", failed.lastError());
		assertTrue(failed.lastError().endsWith("Exception"), failed.lastError());
		assertEquals(0, sender.sentTo(neverWorks).size());
	}

	@Test
	@DisplayName("[mail/R2-S4] A permanent failure fails the job at once with MailRejectedException")
	void permanentFailureFailsAtOnce() {
		// given
		String to = address("rejected");
		sender.failPermanently(to);
		enqueueHello(to);

		// when
		worker.runDue();
		testClock().advance(Duration.ofDays(1));
		worker.runDue();

		// then
		List<JobRows.Row> jobs = jobsFor(to);
		assertEquals(1, jobs.size());
		JobRows.Row job = jobs.get(0);
		assertEquals("failed", job.status());
		assertEquals(1, job.attempts());
		assertEquals("MailRejectedException", job.lastError());
		assertNotNull(job.finishedAt());
		assertEquals(1, sender.callsTo(to));
	}

	@Test
	@DisplayName("[mail/R2-S6] The payload is erased when the job ends, done or failed, and kept while it is retried")
	void payloadIsErasedWhenTheJobEnds() {
		// given
		String sends = address("sends");
		String rejected = address("rejected");
		String retried = address("retried");
		sender.failPermanently(rejected);
		sender.failTemporarily(retried);
		enqueueHello(sends);
		enqueueHello(rejected);
		enqueueHello(retried);

		// then
		for (String to : List.of(sends, rejected, retried)) {
			List<JobRows.Row> jobs = jobsFor(to);
			assertEquals(1, jobs.size());
			JsonNode payload = jobs.get(0).payload();
			assertEquals(to, payload.path("to").asString());
			assertFalse(payload.path("subject").asString().isEmpty());
			assertTrue(payload.path("body").asString().contains("Anna"));
		}

		// when
		worker.runDue();

		// then
		List<JobRows.Row> rows = mailJobs();
		assertEquals(3, rows.size());
		assertEquals(1, rows.stream().filter(row -> "done".equals(row.status())).count());
		assertEquals(1, rows.stream().filter(row -> "failed".equals(row.status())).count());
		assertEquals(1, rows.stream().filter(row -> "queued".equals(row.status())).count());
		for (JobRows.Row row : rows) {
			if ("queued".equals(row.status())) {
				assertEquals(retried, row.payload().path("to").asString());
				assertTrue(row.payload().path("body").asString().contains("Anna"));
			}
			else {
				assertTrue(row.payload().isObject());
				assertEquals(0, row.payload().size(), row.status() + " payload " + row.payload());
			}
		}
	}
}
