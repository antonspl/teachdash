package com.teachdash.jobs.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.jobs.support.JobRows;
import com.teachdash.jobs.support.JobTest;
import com.teachdash.jobs.support.TestJobHandler;

/** jobs R1-S3 to R1-S8: claiming. */
class JobWorkerClaimTest extends JobTest {

	@Test
	@DisplayName("[jobs/R1-S3] A due job runs once with its id and payload and ends done")
	void dueJobRunsOnceAndEndsDone() {
		// given
		testClock().advance(Duration.ofNanos(789));
		Instant start = clock.instant();
		UUID id = rows.insert(JobRows.job("echo").payload("{\"to\":\"a@example.com\"}").runAt(start));
		AtomicReference<Instant> lockedBefore = new AtomicReference<>();
		AtomicReference<Instant> lockedAfter = new AtomicReference<>();
		AtomicReference<JobRows.Row> afterProgress = new AtomicReference<>();
		echo.onHandle(ctx -> {
			lockedBefore.set(rows.read(ctx.jobId()).lockedUntil());
			ctx.setProgress(json("{\"page\":1}"));
			afterProgress.set(rows.read(ctx.jobId()));
			testClock().advance(Duration.ofSeconds(1));
			ctx.extendLease();
			lockedAfter.set(rows.read(ctx.jobId()).lockedUntil());
		});

		// when
		worker.runDue();

		// then
		assertEquals(1, echo.calls().size());
		TestJobHandler.Call call = echo.calls().get(0);
		assertEquals(id, call.jobId());
		assertEquals(json("{\"to\":\"a@example.com\"}"), call.payload());
		assertEquals(1, call.attempt());
		assertEquals(5, call.maxAttempts());
		assertEquals(JobRows.micros(start).plus(Duration.ofMinutes(5)), lockedBefore.get());
		assertEquals(json("{\"page\":1}"), afterProgress.get().progress());
		Instant finish = JobRows.micros(clock.instant());
		assertEquals(finish.plus(Duration.ofMinutes(5)), lockedAfter.get());
		JobRows.Row row = rows.read(id);
		assertEquals("done", row.status());
		assertEquals(1, row.attempts());
		assertEquals(finish, row.finishedAt());
		assertEquals(json("{\"page\":1}"), row.progress());
		assertNull(row.lastError());
	}

	@Test
	@DisplayName("[jobs/R1-S4] A job with a future run time is not claimed until it is due")
	void futureJobIsNotClaimedUntilDue() {
		// given
		Instant runAt = Instant.now(clock).plus(Duration.ofMinutes(10));
		rows.insert(JobRows.job("echo").runAt(runAt));

		// when
		worker.runDue();
		int callsBefore = echo.calls().size();
		testClock().advance(Duration.ofMinutes(10));
		worker.runDue();

		// then
		assertEquals(0, callsBefore);
		assertEquals(1, echo.calls().size());
	}

	@Test
	@DisplayName("[jobs/R1-S5] Two workers polling together run a job once")
	void twoWorkersRunEachJobOnce() {
		// given
		List<UUID> ids = new ArrayList<>();
		for (int i = 0; i < 20; i++) {
			ids.add(rows.insert(JobRows.job("many").runAt(Instant.now(clock).minusSeconds(100 - i))));
		}
		JobWorker second = newWorker();

		// when
		join(runDueTogether(worker, second));

		// then
		Set<UUID> seen = new HashSet<>();
		for (TestJobHandler.Call call : many.calls()) {
			assertTrue(seen.add(call.jobId()), "the handler saw job " + call.jobId() + " twice");
		}
		assertEquals(20, many.calls().size());
		for (UUID id : ids) {
			assertEquals(1, rows.read(id).attempts());
			assertEquals(1, many.callsFor(id).size());
		}
	}

	@Test
	@DisplayName("[jobs/R1-S6] A job of an unknown type fails at once without running")
	void unknownTypeFailsAtOnce() {
		// given
		Instant now = Instant.now(clock);
		UUID early = rows.insert(JobRows.job("nobody").payload("{\"k\":1}").runAt(now.minusSeconds(30)));
		UUID echoId = rows.insert(JobRows.job("echo").runAt(now.minusSeconds(20)));
		UUID late = rows.insert(JobRows.job("nobody").payload("{\"k\":2}").runAt(now.minusSeconds(10)));

		// when
		worker.runDue();

		// then
		for (UUID id : List.of(early, late)) {
			JobRows.Row row = rows.read(id);
			assertEquals("failed", row.status());
			assertEquals("UNKNOWN_TYPE", row.lastError());
			assertEquals(1, row.attempts());
			assertTrue(row.finishedAt() != null);
		}
		assertEquals(json("{\"k\":1}"), rows.read(early).payload());
		assertEquals(json("{\"k\":2}"), rows.read(late).payload());
		assertEquals("done", rows.read(echoId).status());
		assertEquals(1, echo.calls().size());
	}

	@Test
	@DisplayName("[jobs/R1-S7] The limit per type is never exceeded, also when two workers claim together")
	void typeLimitHoldsWithTwoWorkers() {
		// given
		capped.blocking();
		single.blocking();
		Instant now = Instant.now(clock);
		for (int i = 0; i < 6; i++) {
			rows.insert(JobRows.job("capped").runAt(now.minusSeconds(100 - i)));
		}
		JobWorker second = newWorker();

		// when
		runDueTogether(worker, second);
		await("four capped jobs running", () -> rows.count("capped", "running") >= 4);
		pause(Duration.ofMillis(500));

		// then
		assertEquals(4, rows.count("capped", "running"));
		assertEquals(2, rows.count("capped", "queued"));

		// given
		List<UUID> singles = new ArrayList<>();
		for (int i = 0; i < 3; i++) {
			singles.add(rows.insert(JobRows.job("single").runAt(now.minusSeconds(50 - i))));
		}

		// when
		runDueTogether(worker, second);
		await("one single job running", () -> rows.count("single", "running") >= 1);
		pause(Duration.ofMillis(500));

		// then
		assertEquals(1, rows.count("single", "running"));
		assertEquals(2, rows.count("single", "queued"));
		assertEquals(4, rows.count("capped", "running"));
		UUID first = singles.stream().filter(id -> statusOf(id).equals("running")).findFirst().orElseThrow();

		// when
		single.release(first);
		runDueTogether(worker, second);
		await("the first single job done", () -> statusOf(first).equals("done"));
		await("the next single job claimed", () -> rows.count("single", "running") == 1);
		pause(Duration.ofMillis(500));

		// then
		assertEquals(1, rows.count("single", "running"));
		assertEquals(1, rows.count("single", "queued"));
		assertEquals("done", statusOf(first));
	}

	@Test
	@DisplayName("[jobs/R1-S8] The limit per key holds for one key and leaves other keys and unkeyed jobs free")
	void keyLimitHoldsForOneKey() {
		// given
		keyed.blocking();
		Instant now = Instant.now(clock);
		UUID firstA = rows.insert(JobRows.job("keyed").key("A").runAt(now.minusSeconds(40)));
		UUID secondA = rows.insert(JobRows.job("keyed").key("A").runAt(now.minusSeconds(30)));
		UUID keyB = rows.insert(JobRows.job("keyed").key("B").runAt(now.minusSeconds(20)));
		UUID unkeyed = rows.insert(JobRows.job("keyed").runAt(now.minusSeconds(10)));
		JobWorker second = newWorker();

		// when
		runDueTogether(worker, second, worker);
		await("three keyed jobs running", () -> rows.count("keyed", "running") >= 3);
		pause(Duration.ofMillis(500));

		// then
		assertEquals("running", statusOf(firstA));
		assertEquals("running", statusOf(keyB));
		assertEquals("running", statusOf(unkeyed));
		assertEquals("queued", statusOf(secondA));

		// when
		keyed.release(firstA);
		await("the first job of key A done", () -> statusOf(firstA).equals("done"));
		runDueTogether(second);
		await("the second job of key A claimed", () -> statusOf(secondA).equals("running"));

		// then
		assertEquals("running", statusOf(secondA));
		assertEquals("done", statusOf(firstA));
	}

	@Test
	@DisplayName("A claim made inside a caller's transaction is committed on its own and survives the rollback")
	void claimInsideOuterTransactionSurvivesRollback() {
		// given
		UUID id = rows.insert(JobRows.job("echo"));

		// when
		List<ClaimedJob> claimed = transaction.execute(status -> {
			List<ClaimedJob> result = worker.claim(1);
			status.setRollbackOnly();
			return result;
		});

		// then
		assertEquals(1, claimed.size());
		JobRows.Row row = rows.read(id);
		assertEquals("running", row.status());
		assertEquals(1, row.attempts());
	}
}
