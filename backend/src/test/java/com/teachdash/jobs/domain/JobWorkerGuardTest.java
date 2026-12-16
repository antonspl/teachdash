package com.teachdash.jobs.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.jobs.support.JobRows;
import com.teachdash.jobs.support.JobTest;

/** Guard tests of give-back, Error settling and type rotation; not spec scenarios. */
class JobWorkerGuardTest extends JobTest {

	@Test
	@DisplayName("A job given back is queued again with the attempt of its claim not counted")
	void givenBackJobIsQueuedAgain() {
		// given
		UUID id = rows.insert(JobRows.job("echo"));
		ClaimedJob claimed = worker.claim(1).getFirst();
		assertEquals("running", statusOf(id));
		assertEquals(1, rows.read(id).attempts());

		// when
		worker.giveBack(claimed);

		// then
		JobRows.Row row = rows.read(id);
		assertEquals("queued", row.status());
		assertEquals(0, row.attempts());
		assertNull(row.lockedUntil());
		assertEquals(0, echo.calls().size());
	}

	@Test
	@DisplayName("A job whose lease token changed is not released")
	void jobWithOtherTokenIsNotReleased() {
		// given
		UUID id = rows.insert(JobRows.job("echo"));
		ClaimedJob claimed = worker.claim(1).getFirst();

		// when
		boolean released = repository.release(id, claimed.lockedUntil().plusSeconds(1));

		// then
		assertFalse(released);
		JobRows.Row row = rows.read(id);
		assertEquals("running", row.status());
		assertEquals(1, row.attempts());
	}

	@Test
	@DisplayName("A handler that throws an Error is retried while attempts are left")
	void handlerErrorIsRetried() {
		// given
		UUID id = rows.insert(JobRows.job("echo"));
		echo.onHandle(ctx -> {
			throw new AssertionError("broken");
		});

		// when
		worker.runDue();

		// then
		JobRows.Row row = rows.read(id);
		assertEquals("queued", row.status());
		assertEquals("AssertionError", row.lastError());
		assertNull(row.lockedUntil());
		assertEquals(1, echo.calls().size());
	}

	@Test
	@DisplayName("A handler that throws an Error on its last attempt fails the job")
	void handlerErrorOnLastAttemptFailsJob() {
		// given
		UUID id = rows.insert(JobRows.job("echo").maxAttempts(1));
		echo.onHandle(ctx -> {
			throw new AssertionError("broken");
		});

		// when
		worker.runDue();

		// then
		JobRows.Row row = rows.read(id);
		assertEquals("failed", row.status());
		assertEquals("AssertionError", row.lastError());
		assertTrue(row.finishedAt() != null);
	}

	@Test
	@DisplayName("A virtual machine error is settled on the row and then thrown again")
	void virtualMachineErrorIsSettledAndRethrown() {
		// given
		UUID id = rows.insert(JobRows.job("echo"));
		echo.onHandle(ctx -> {
			throw new StackOverflowError();
		});

		// when
		// then
		assertThrows(StackOverflowError.class, () -> worker.runDue());
		JobRows.Row row = rows.read(id);
		assertEquals("queued", row.status());
		assertEquals("StackOverflowError", row.lastError());
	}

	@Test
	@DisplayName("A type sorted late is claimed while an earlier type always has jobs and one thread is free")
	void lateTypeIsClaimedWhileEarlierTypeHasJobs() {
		// given
		JobWorker fresh = newWorker();
		Instant start = Instant.now(clock);
		for (int i = 0; i < 30; i++) {
			rows.insert(JobRows.job("many").runAt(start));
		}
		UUID single = rows.insert(JobRows.job("single").runAt(start));

		// when
		for (int i = 0; i < 20; i++) {
			fresh.claim(1);
		}

		// then
		assertEquals("running", statusOf(single));
	}
}
