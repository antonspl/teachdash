package com.teachdash.jobs.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.IllegalTransactionStateException;

import com.teachdash.jobs.support.JobRows;
import com.teachdash.jobs.support.JobTest;

/** Guard tests of the enqueue overloads other than the JsonNode one; not spec scenarios. */
class JobQueueGuardTest extends JobTest {

	@Autowired
	private JobQueue queue;

	@Test
	@DisplayName("An Object payload is refused outside a transaction and nothing is stored")
	void objectPayloadOutsideTransactionIsRefused() {
		// given
		Instant runAt = Instant.now(clock);

		// when
		// then
		assertThrows(IllegalTransactionStateException.class, () -> queue.enqueue("echo", Map.of("a", 1), runAt));
		assertThrows(IllegalTransactionStateException.class,
				() -> queue.enqueue("echo", Map.of("a", 1), runAt, "key"));
		assertThrows(IllegalTransactionStateException.class,
				() -> queue.enqueue("echo", json("{\"a\":1}"), runAt, "key"));
		assertEquals(0, rows.count());
	}

	@Test
	@DisplayName("The key overload stores the concurrency key")
	void keyOverloadStoresConcurrencyKey() {
		// given
		Instant runAt = Instant.now(clock);

		// when
		UUID withJson = transaction.execute(status -> queue.enqueue("echo", json("{\"a\":1}"), runAt, "json-key"));
		UUID withObject = transaction.execute(status -> queue.enqueue("echo", Map.of("a", 1), runAt, "object-key"));

		// then
		assertEquals("json-key", rows.read(withJson).concurrencyKey());
		assertEquals("object-key", rows.read(withObject).concurrencyKey());
	}

	@Test
	@DisplayName("An Object payload is stored as its JSON and the plain overloads store no key")
	void objectPayloadIsStoredAsJson() {
		// given
		Instant runAt = Instant.now(clock);

		// when
		UUID id = transaction.execute(status -> queue.enqueue("echo", Map.of("a", 1), runAt));

		// then
		JobRows.Row row = rows.read(id);
		assertEquals(json("{\"a\":1}"), row.payload());
		assertNull(row.concurrencyKey());
		assertEquals("queued", row.status());
	}
}
