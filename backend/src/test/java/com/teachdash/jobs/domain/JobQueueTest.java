package com.teachdash.jobs.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.transaction.IllegalTransactionStateException;

import com.teachdash.jobs.support.JobRows;
import com.teachdash.jobs.support.JobTest;
import com.teachdash.jobs.support.TestJobHandler;

import tools.jackson.databind.JsonNode;

/** jobs R1-S1, R1-S2 and R1-S10. */
class JobQueueTest extends JobTest {

	@Autowired
	private JobQueue queue;

	/** Two handlers of the type echo, for the second application. */
	@TestConfiguration(proxyBeanMethods = false)
	static class DuplicateEchoHandlers {

		@Bean
		TestJobHandler firstEcho() {
			return new TestJobHandler("echo");
		}

		@Bean
		TestJobHandler secondEcho() {
			return new TestJobHandler("echo");
		}
	}

	@Test
	@DisplayName("[jobs/R1-S1] A commit leaves exactly one job and a rollback leaves none")
	void commitLeavesOneJobAndRollbackNone() {
		// given
		JsonNode payload = json("{\"to\":\"a@example.com\",\"n\":3}");
		Instant runAt = JobRows.micros(Instant.now(clock).plusSeconds(90));

		// when
		UUID id = transaction.execute(status -> queue.enqueue("echo", payload, runAt));
		assertThrows(IllegalStateException.class, () -> transaction.executeWithoutResult(status -> {
			queue.enqueue("echo", payload, runAt);
			throw new IllegalStateException("roll back");
		}));

		// then
		assertEquals(1, rows.count());
		JobRows.Row row = rows.read(id);
		assertEquals("queued", row.status());
		assertEquals(0, row.attempts());
		assertEquals(5, row.maxAttempts());
		assertEquals(payload, row.payload());
		assertEquals(runAt, row.runAt());
		assertNull(row.concurrencyKey());
		assertNull(row.finishedAt());
	}

	@Test
	@DisplayName("[jobs/R1-S2] Enqueue outside a transaction is refused")
	void enqueueOutsideTransactionIsRefused() {
		// given
		JsonNode payload = json("{}");

		// when
		assertThrows(IllegalTransactionStateException.class,
				() -> queue.enqueue("echo", payload, Instant.now(clock)));

		// then
		assertEquals(0, rows.count());
	}

	@Test
	@DisplayName("[jobs/R1-S10] Two handlers of one type stop the application at startup")
	void duplicateHandlerTypeStopsStartup() {
		// given
		Map<String, String> properties = Map.of();

		// when
		RuntimeException failure = assertThrows(RuntimeException.class, () -> {
			try (ConfigurableApplicationContext app = startSecondApplication(DuplicateEchoHandlers.class, properties)) {
				// started
			}
		});

		// then
		StringBuilder messages = new StringBuilder();
		for (Throwable cause = failure; cause != null; cause = cause.getCause()) {
			messages.append(cause.getMessage()).append('\n');
		}
		assertTrue(messages.toString().contains("echo"), "the failure names the type: " + messages);
	}
}
