package com.teachdash.jobs.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.jobs.support.JobLogCapture;
import com.teachdash.jobs.support.JobMetrics;
import com.teachdash.jobs.support.JobRows;
import com.teachdash.jobs.support.JobTest;

import tools.jackson.databind.JsonNode;

/** jobs R3-S1 to R3-S7: lease expiry, extension, progress and the stale-result guard. */
class JobWorkerRecoveryTest extends JobTest {

	private static final long WAIT_SECONDS = 30;

	@Test
	@DisplayName("[jobs/R3-S1] An expired running job is claimed again and counts as an attempt")
	void expiredRunningJobIsClaimedAgain() {
		// given
		UUID id = rows.insert(JobRows.job("echo").status("running").attempts(1)
				.lockedUntil(Instant.now(clock).minusSeconds(1)));

		// when
		worker.runDue();

		// then
		assertEquals(1, echo.calls().size());
		assertEquals(id, echo.calls().get(0).jobId());
		assertEquals(2, echo.calls().get(0).attempt());
		JobRows.Row row = rows.read(id);
		assertEquals("done", row.status());
		assertEquals(2, row.attempts());
	}

	@Test
	@DisplayName("[jobs/R3-S2] A running job inside its lease is never claimed")
	void runningJobInsideLeaseIsNeverClaimed() {
		// given
		Instant lockedUntil = Instant.now(clock).plusSeconds(1);
		UUID id = rows.insert(JobRows.job("echo").status("running").attempts(1).lockedUntil(lockedUntil));
		JobRows.Row untouched = rows.read(id);

		// when
		worker.runDue();

		// then
		assertEquals(0, echo.calls().size());
		assertEquals(untouched, rows.read(id));

		// when
		testClock().advance(Duration.ofSeconds(1));
		worker.runDue();

		// then
		assertEquals(0, echo.calls().size());
		assertEquals(untouched, rows.read(id));

		// when
		testClock().advance(Duration.ofSeconds(1));
		worker.runDue();

		// then
		assertEquals(1, echo.calls().size());
		assertEquals(2, echo.calls().get(0).attempt());
	}

	@Test
	@DisplayName("[jobs/R3-S3] An expired job with no attempts left fails with LEASE_EXPIRED without running")
	void expiredJobWithoutAttemptsLeftFails() {
		// given
		Instant past = Instant.now(clock).minusSeconds(1);
		UUID erasingJob = rows.insert(JobRows.job("erasing").status("running").attempts(5).lockedUntil(past)
				.payload("{\"link\":\"a\"}"));
		UUID plainJob = rows.insert(JobRows.job("echo").status("running").attempts(5).lockedUntil(past)
				.payload("{\"link\":\"b\"}"));

		// when
		worker.runDue();

		// then
		for (UUID id : List.of(erasingJob, plainJob)) {
			JobRows.Row row = rows.read(id);
			assertEquals("failed", row.status());
			assertEquals("LEASE_EXPIRED", row.lastError());
			assertNotNull(row.finishedAt());
		}
		assertEquals(0, echo.calls().size());
		assertEquals(0, erasing.calls().size());
		assertEquals(json("{}"), rows.read(erasingJob).payload());
		assertEquals(json("{\"link\":\"b\"}"), rows.read(plainJob).payload());
		assertEquals(
				Map.of(JobMetrics.key("erasing", "failed"), 1.0, JobMetrics.key("echo", "failed"), 1.0),
				metrics.series());
	}

	@Test
	@DisplayName("[jobs/R3-S4] Extending the lease keeps a long job from being claimed again")
	void extendingLeaseKeepsJobFromBeingClaimed() {
		// given
		Instant start = Instant.now(clock);
		UUID id = rows.insert(JobRows.job("echo").runAt(start));
		CountDownLatch entered = new CountDownLatch(1);
		CountDownLatch firstStep = new CountDownLatch(1);
		CountDownLatch extended = new CountDownLatch(1);
		CountDownLatch secondStep = new CountDownLatch(1);
		CountDownLatch overloaded = new CountDownLatch(1);
		CountDownLatch finish = new CountDownLatch(1);
		echo.onHandle(ctx -> {
			entered.countDown();
			firstStep.await(WAIT_SECONDS, TimeUnit.SECONDS);
			ctx.extendLease();
			extended.countDown();
			secondStep.await(WAIT_SECONDS, TimeUnit.SECONDS);
			ctx.extendLease(Duration.ofMinutes(30));
			overloaded.countDown();
			finish.await(WAIT_SECONDS, TimeUnit.SECONDS);
		});
		JobWorker second = newWorker();
		List<Future<?>> first = runDueTogether(worker);
		awaitLatch("the handler started", entered);

		// when
		testClock().advance(Duration.ofMinutes(4));
		firstStep.countDown();
		awaitLatch("the first extension", extended);
		testClock().advance(Duration.ofMinutes(2));
		join(runDueTogether(second));

		// then
		assertEquals(JobRows.micros(start.plus(Duration.ofMinutes(9))), rows.read(id).lockedUntil());
		assertEquals(1, echo.calls().size());
		assertEquals("running", statusOf(id));

		// when
		secondStep.countDown();
		awaitLatch("the second extension", overloaded);

		// then
		assertEquals(JobRows.micros(Instant.now(clock).plus(Duration.ofMinutes(30))), rows.read(id).lockedUntil());
		finish.countDown();
		join(first);
	}

	@Test
	@DisplayName("[jobs/R3-S5] Progress is stored on the running job and read back by the handler and by id")
	void progressIsStoredAndReadBack() {
		// given
		JsonNode progress = json("{\"page\":3}");
		UUID stored = rows.insert(JobRows.job("echo"));
		AtomicReference<JsonNode> readBack = new AtomicReference<>();
		CountDownLatch finish = new CountDownLatch(1);
		echo.onHandle(ctx -> {
			ctx.setProgress(progress);
			readBack.set(ctx.progress());
			finish.await(WAIT_SECONDS, TimeUnit.SECONDS);
		});

		// when
		List<Future<?>> running = runDueTogether(worker);
		await("the progress stored", () -> rows.read(stored).progress() != null && readBack.get() != null);

		// then
		assertEquals(progress, rows.read(stored).progress());
		assertEquals(progress, readBack.get());
		assertEquals(Optional.of(progress), repository.findProgress(stored));
		finish.countDown();
		join(running);

		// given
		UUID never = rows.insert(JobRows.job("capped"));
		AtomicReference<JsonNode> seen = new AtomicReference<>();
		capped.onHandle(ctx -> seen.set(ctx.progress()));

		// when
		worker.runDue();

		// then
		assertEquals(json("{}"), seen.get());
		assertEquals(Optional.empty(), repository.findProgress(never));
	}

	@Test
	@DisplayName("[jobs/R3-S6] A re-claimed job resumes with the stored progress")
	void reclaimedJobResumesWithStoredProgress() {
		// given
		UUID id = rows.insert(JobRows.job("echo"));
		CountDownLatch stored = new CountDownLatch(1);
		CountDownLatch crashed = new CountDownLatch(1);
		AtomicReference<JsonNode> resumed = new AtomicReference<>();
		echo.onHandle(ctx -> {
			if (ctx.attempt() == 1) {
				ctx.setProgress(json("{\"done\":2}"));
				stored.countDown();
				crashed.await(WAIT_SECONDS, TimeUnit.SECONDS);
			}
			else {
				resumed.set(ctx.progress());
			}
		});
		List<Future<?>> first = runDueTogether(worker);
		awaitLatch("the progress stored", stored);

		// when
		testClock().advance(Duration.ofMinutes(6));
		worker.runDue();

		// then
		assertEquals(json("{\"done\":2}"), resumed.get());
		JobRows.Row row = rows.read(id);
		assertEquals("done", row.status());
		assertEquals(2, row.attempts());
		assertEquals(json("{\"done\":2}"), row.progress());
		crashed.countDown();
		join(first);
	}

	@Test
	@DisplayName("[jobs/R3-S7] A result from a worker that lost its lease is discarded")
	void lateResultIsDiscarded() {
		lateResultIsDiscarded(false);
	}

	@Test
	@DisplayName("[jobs/R3-S7] A failure from a worker that lost its lease is discarded")
	void lateFailureIsDiscarded() {
		lateResultIsDiscarded(true);
	}

	private void lateResultIsDiscarded(boolean throwsLate) {
		// given
		UUID id = rows.insert(JobRows.job("echo").payload("{\"link\":\"secret-link-123\"}"));
		CountDownLatch entered = new CountDownLatch(1);
		CountDownLatch release = new CountDownLatch(1);
		echo.onHandle(ctx -> {
			if (ctx.attempt() == 1) {
				entered.countDown();
				release.await(WAIT_SECONDS, TimeUnit.SECONDS);
				ctx.extendLease();
				ctx.setProgress(json("{\"late\":true}"));
				if (throwsLate) {
					throw new IllegalStateException("late");
				}
			}
		});
		JobWorker second = newWorker();
		List<Future<?>> first = runDueTogether(worker);
		awaitLatch("worker 1 in the handler", entered);
		testClock().advance(Duration.ofMinutes(6));
		join(runDueTogether(second));
		JobRows.Row finished = rows.read(id);
		assertEquals("done", finished.status());
		assertEquals(2, finished.attempts());

		try (JobLogCapture logs = new JobLogCapture()) {
			// when
			release.countDown();
			join(first);

			// then
			assertEquals(finished, rows.read(id));
			assertNull(rows.read(id).lastError());
			assertEquals(Map.of(JobMetrics.key("echo", "done"), 1.0), metrics.series());
			assertTrue(logs.lines().stream().anyMatch(line -> line.toLowerCase().contains("discard")
					&& line.contains(id.toString())), "no log line says the result was discarded");
			assertFalse(logs.text().contains("secret-link-123"));
		}
	}

	@Test
	@DisplayName("Storing a null progress is rejected before the database and leaves the job untouched")
	void nullProgressIsRejected() {
		// given
		UUID id = rows.insert(JobRows.job("echo"));
		AtomicReference<Throwable> thrown = new AtomicReference<>();
		AtomicReference<JobRows.Row> afterCall = new AtomicReference<>();
		AtomicReference<JsonNode> progressInHandler = new AtomicReference<>();
		echo.onHandle(ctx -> {
			try {
				ctx.setProgress(null);
			}
			catch (RuntimeException e) {
				thrown.set(e);
			}
			afterCall.set(rows.read(ctx.jobId()));
			progressInHandler.set(ctx.progress());
		});

		// when
		worker.runDue();

		// then
		assertTrue(thrown.get() instanceof IllegalArgumentException, "no IllegalArgumentException: " + thrown.get());
		assertNull(afterCall.get().progress());
		assertEquals(json("{}"), progressInHandler.get());
		assertEquals("done", rows.read(id).status());
	}

	@Test
	@DisplayName("A lease of null, zero or a negative length is rejected and the lease end stays")
	void nonPositiveLeaseIsRejected() {
		// given
		UUID id = rows.insert(JobRows.job("echo"));
		List<Throwable> thrown = new java.util.concurrent.CopyOnWriteArrayList<>();
		AtomicReference<Instant> before = new AtomicReference<>();
		AtomicReference<Instant> after = new AtomicReference<>();
		echo.onHandle(ctx -> {
			before.set(rows.read(ctx.jobId()).lockedUntil());
			for (Duration lease : new Duration[] { null, Duration.ZERO, Duration.ofSeconds(-1) }) {
				try {
					ctx.extendLease(lease);
				}
				catch (RuntimeException e) {
					thrown.add(e);
				}
			}
			after.set(rows.read(ctx.jobId()).lockedUntil());
		});

		// when
		worker.runDue();

		// then
		assertEquals(3, thrown.size());
		assertTrue(thrown.stream().allMatch(e -> e instanceof IllegalArgumentException), thrown.toString());
		assertEquals(before.get(), after.get());
		assertEquals("done", rows.read(id).status());
	}

	@Test
	@DisplayName("A handler whose lease ran out cannot extend it or store progress, even before the job is claimed again")
	void expiredHandlerCannotReviveItsLease() {
		// given
		Instant start = Instant.now(clock);
		UUID a = rows.insert(JobRows.job("single").runAt(start));
		CountDownLatch aEntered = new CountDownLatch(1);
		CountDownLatch aGo = new CountDownLatch(1);
		CountDownLatch bEntered = new CountDownLatch(1);
		CountDownLatch bGo = new CountDownLatch(1);
		AtomicReference<JobRows.Row> aAfter = new AtomicReference<>();
		AtomicReference<Instant> aLease = new AtomicReference<>();
		single.onHandle(ctx -> {
			if (ctx.attempt() == 1 && aEntered.getCount() > 0) {
				aLease.set(rows.read(ctx.jobId()).lockedUntil());
				aEntered.countDown();
				aGo.await(WAIT_SECONDS, TimeUnit.SECONDS);
				ctx.extendLease();
				ctx.setProgress(json("{\"late\":true}"));
				aAfter.set(rows.read(ctx.jobId()));
			}
			else {
				bEntered.countDown();
				bGo.await(WAIT_SECONDS, TimeUnit.SECONDS);
			}
		});
		JobWorker second = newWorker();
		List<Future<?>> first = runDueTogether(worker);
		awaitLatch("job A in the handler", aEntered);
		UUID b = rows.insert(JobRows.job("single").runAt(start.minusSeconds(60)));
		testClock().advance(Duration.ofMinutes(6));
		List<Future<?>> secondRun = runDueTogether(second);
		awaitLatch("job B in the handler", bEntered);

		// when
		aGo.countDown();
		join(first);

		// then
		assertEquals(JobRows.micros(aLease.get()), aAfter.get().lockedUntil());
		assertNull(aAfter.get().progress());
		assertEquals("running", statusOf(b));
		bGo.countDown();
		join(secondRun);
	}

	@Test
	@DisplayName("A job claimed in a batch whose lease ran out while the earlier jobs ran is given back unrun")
	void jobWithExpiredLeaseInBatchIsGivenBack() {
		// given
		Instant start = Instant.now(clock);
		UUID first = rows.insert(JobRows.job("many").runAt(start.minusSeconds(10)));
		UUID second = rows.insert(JobRows.job("many").runAt(start.minusSeconds(5)));
		AtomicReference<Instant> leaseEndSeenBySecond = new AtomicReference<>();
		AtomicReference<Instant> clockSeenBySecond = new AtomicReference<>();
		many.onHandle(ctx -> {
			if (ctx.jobId().equals(first)) {
				testClock().advance(Duration.ofMinutes(6));
			}
			else {
				leaseEndSeenBySecond.set(rows.read(ctx.jobId()).lockedUntil());
				clockSeenBySecond.set(Instant.now(clock));
			}
		});

		// when
		worker.runDue();

		// then
		assertEquals(1, many.callsFor(second).size());
		assertEquals(1, many.callsFor(second).get(0).attempt());
		assertTrue(!leaseEndSeenBySecond.get().isBefore(JobRows.micros(clockSeenBySecond.get())),
				"the handler ran under an expired lease");
		JobRows.Row row = rows.read(second);
		assertEquals("done", row.status());
		assertEquals(1, row.attempts());
		assertEquals("done", rows.read(first).status());
	}

	private void awaitLatch(String what, CountDownLatch latch) {
		try {
			if (!latch.await(10, TimeUnit.SECONDS)) {
				throw new AssertionError("Timed out waiting for " + what);
			}
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw new AssertionError("Interrupted waiting for " + what, e);
		}
	}
}
