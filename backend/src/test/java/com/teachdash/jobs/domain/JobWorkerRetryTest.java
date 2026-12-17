package com.teachdash.jobs.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.jobs.support.JobLogCapture;
import com.teachdash.jobs.support.JobMetrics;
import com.teachdash.jobs.support.JobRows;
import com.teachdash.jobs.support.JobTest;

/** jobs R2-S1 to R2-S10: retry, failure, erasure, the counter and housekeeping. */
class JobWorkerRetryTest extends JobTest {

	private static final String SECRET = "secret-link-123";

	@Test
	@DisplayName("[jobs/R2-S1] The first failure queues the job again after 30 seconds")
	void firstFailureQueuesAfterThirtySeconds() {
		// given
		Instant start = Instant.now(clock);
		UUID id = rows.insert(JobRows.job("echo").payload("{\"link\":\"" + SECRET + "\"}").runAt(start));
		echo.throwing(() -> new IllegalStateException("cannot send " + SECRET));

		// when
		worker.runDue();

		// then
		JobRows.Row row = rows.read(id);
		assertEquals("queued", row.status());
		assertEquals(1, row.attempts());
		assertEquals(JobRows.micros(start.plusSeconds(30)), row.runAt());
		assertEquals("IllegalStateException", row.lastError());
		assertNull(row.finishedAt());
		assertNull(row.lockedUntil());
		assertEquals(1, echo.calls().size());

		// when
		testClock().advance(Duration.ofSeconds(29));
		worker.runDue();

		// then
		assertEquals(1, echo.calls().size());

		// when
		testClock().advance(Duration.ofSeconds(1));
		worker.runDue();

		// then
		assertEquals(2, echo.calls().size());
		assertEquals(2, rows.read(id).attempts());
	}

	@Test
	@DisplayName("[jobs/R2-S2] The delay doubles with each attempt and stops growing at one hour")
	void delayDoublesAndStopsAtOneHour() {
		// given
		echo.throwing(() -> new IllegalStateException("fails"));
		UUID shortJob = rows.insert(JobRows.job("echo"));

		// when
		List<Long> shortDelays = delaysUntilEnd(shortJob, 11);

		// then
		assertEquals(List.of(30L, 60L, 120L, 240L), shortDelays);
		assertEquals("failed", statusOf(shortJob));

		// given
		UUID longJob = rows.insert(JobRows.job("echo").maxAttempts(20));

		// when
		List<Long> longDelays = delaysUntilEnd(longJob, 11);

		// then
		assertEquals(List.of(30L, 60L, 120L, 240L, 480L, 960L, 1920L, 3600L, 3600L, 3600L, 3600L), longDelays);
		assertEquals("queued", statusOf(longJob));
	}

	@Test
	@DisplayName("[jobs/R2-S3] The job fails after the last attempt and is not run again")
	void jobFailsAfterLastAttempt() {
		// given
		echo.throwing(() -> new IllegalStateException("fails"));
		UUID id = rows.insert(JobRows.job("echo"));

		// when
		for (int run = 1; run <= 5; run++) {
			worker.runDue();
			JobRows.Row row = rows.read(id);
			if (row.status().equals("queued")) {
				testClock().advance(Duration.between(Instant.now(clock), row.runAt()));
			}
		}
		testClock().advance(Duration.ofDays(1));
		worker.runDue();

		// then
		JobRows.Row row = rows.read(id);
		assertEquals("failed", row.status());
		assertEquals(5, row.attempts());
		assertNotNull(row.finishedAt());
		assertEquals("IllegalStateException", row.lastError());
		assertEquals(5, echo.calls().size());
	}

	@Test
	@DisplayName("[jobs/R2-S4] A permanent failure fails the job at once")
	void permanentFailureFailsAtOnce() {
		// given
		echo.throwing(() -> new PermanentJobFailure("no retry"));
		UUID id = rows.insert(JobRows.job("echo"));

		// when
		worker.runDue();

		// then
		JobRows.Row row = rows.read(id);
		assertEquals("failed", row.status());
		assertEquals(1, row.attempts());
		assertNotNull(row.finishedAt());
		assertEquals("PermanentJobFailure", row.lastError());

		// when
		testClock().advance(Duration.ofDays(1));
		worker.runDue();

		// then
		assertEquals(1, echo.calls().size());
	}

	@Test
	@DisplayName("[jobs/R2-S5] Errors and logs carry ids, types and outcomes, never the payload or the exception message")
	void logsNeverCarryPayloadOrMessage() {
		// given
		String payload = "{\"link\":\"" + SECRET + "\"}";
		UUID succeeding = rows.insert(JobRows.job("echo").payload(payload));
		UUID throwing = rows.insert(JobRows.job("capped").payload(payload));
		UUID permanent = rows.insert(JobRows.job("single").payload(payload));
		capped.throwing(() -> new IllegalStateException("cannot open " + SECRET));
		single.throwing(() -> new PermanentJobFailure("cannot open " + SECRET));

		try (JobLogCapture logs = new JobLogCapture()) {
			// when
			worker.runDue();

			// then
			assertFalse(logs.text().contains(SECRET), "a log line carries the payload text");
			assertTrue(hasLine(logs, succeeding, "echo", "done"), "no log line names the finished job");
			assertTrue(hasLine(logs, throwing, "capped", "retry"), "no log line names the retried job");
			assertTrue(hasLine(logs, permanent, "single", "failed"), "no log line names the failed job");
		}
		for (JobRows.Row row : rows.readAll()) {
			assertFalse(String.valueOf(row.lastError()).contains(SECRET));
		}
		for (String tag : metrics.series().keySet()) {
			assertFalse(tag.contains(SECRET));
		}
		assertEquals(3, metrics.series().size());
	}

	@Test
	@DisplayName("[jobs/R2-S6] A handler that asks for erasure has the payload replaced by an empty object when the job ends")
	void erasingHandlerReplacesPayloadWhenJobEnds() {
		// given
		erasing.onHandle(ctx -> {
			switch (ctx.payload().get("mode").asString()) {
				case "permanent" -> throw new PermanentJobFailure("no retry");
				case "retry" -> throw new IllegalStateException("again");
				default -> {
				}
			}
		});
		UUID done = rows.insert(JobRows.job("erasing").payload("{\"mode\":\"ok\",\"link\":\"a\"}"));
		UUID failed = rows.insert(JobRows.job("erasing").payload("{\"mode\":\"permanent\",\"link\":\"b\"}"));
		UUID retried = rows.insert(JobRows.job("erasing").payload("{\"mode\":\"retry\",\"link\":\"c\"}"));
		UUID plain = rows.insert(JobRows.job("echo").payload("{\"link\":\"d\"}"));

		// when
		worker.runDue();

		// then
		assertEquals("done", statusOf(done));
		assertEquals(json("{}"), rows.read(done).payload());
		assertEquals("failed", statusOf(failed));
		assertEquals(json("{}"), rows.read(failed).payload());
		assertEquals("queued", statusOf(retried));
		assertEquals(json("{\"mode\":\"retry\",\"link\":\"c\"}"), rows.read(retried).payload());
		assertEquals("done", statusOf(plain));
		assertEquals(json("{\"link\":\"d\"}"), rows.read(plain).payload());
	}

	@Test
	@DisplayName("[jobs/R2-S7] Counter jobs.finished is counted per type and outcome")
	void counterIsCountedPerTypeAndOutcome() {
		// given
		rows.insert(JobRows.job("echo"));
		rows.insert(JobRows.job("capped"));
		rows.insert(JobRows.job("single"));
		rows.insert(JobRows.job("nobody"));
		capped.throwing(() -> new IllegalStateException("once"));
		single.throwing(() -> new PermanentJobFailure("for good"));

		// when
		worker.runDue();

		// then
		assertEquals(
				Map.of(
						JobMetrics.key("echo", "done"), 1.0,
						JobMetrics.key("capped", "retry"), 1.0,
						JobMetrics.key("single", "failed"), 1.0,
						JobMetrics.key("unknown", "failed"), 1.0),
				metrics.series());
	}

	@Test
	@DisplayName("[jobs/R2-S8] Finished jobs are deleted 14 days after they finished and queued and running jobs stay")
	void housekeepingDeletesFinishedJobsAfterFourteenDays() {
		// given
		Instant now = JobRows.micros(Instant.now(clock));
		Instant boundary = now.minus(Duration.ofDays(14));
		Instant older = boundary.minusSeconds(1);
		Instant longAgo = now.minus(Duration.ofDays(60));
		UUID doneOnBoundary = rows
				.insert(JobRows.job().status("done").attempts(1).createdAt(longAgo).finishedAt(boundary));
		UUID failedOnBoundary = rows
				.insert(JobRows.job().status("failed").attempts(5).createdAt(longAgo).finishedAt(boundary));
		UUID doneOlder = rows.insert(JobRows.job().status("done").attempts(1).createdAt(longAgo).finishedAt(older));
		UUID failedOlder = rows.insert(JobRows.job().status("failed").attempts(5).createdAt(longAgo).finishedAt(older));
		UUID queued = rows.insert(JobRows.job().createdAt(longAgo).runAt(now.plusSeconds(3600)));
		UUID running = rows.insert(JobRows.job().status("running").attempts(1).createdAt(longAgo)
				.lockedUntil(now.plusSeconds(3600)));

		// when
		worker.housekeeping();

		// then
		assertFalse(rows.exists(doneOlder));
		assertFalse(rows.exists(failedOlder));
		assertTrue(rows.exists(doneOnBoundary));
		assertTrue(rows.exists(failedOnBoundary));
		assertTrue(rows.exists(queued));
		assertTrue(rows.exists(running));
	}

	@Test
	@DisplayName("[jobs/R2-S9] A permanent failure with a code stores the code and never its message")
	void permanentFailureWithCodeStoresCode() {
		// given
		UUID id = rows.insert(JobRows.job("echo").payload("{\"link\":\"" + SECRET + "\"}"));
		echo.throwing(() -> new PermanentJobFailure("cannot open " + SECRET, "SAMPLE_CODE"));

		try (JobLogCapture logs = new JobLogCapture()) {
			// when
			worker.runDue();

			// then
			JobRows.Row row = rows.read(id);
			assertEquals("failed", row.status());
			assertEquals(1, row.attempts());
			assertNotNull(row.finishedAt());
			assertEquals("SAMPLE_CODE", row.lastError());
			assertTrue(logs.text().contains("SAMPLE_CODE"), "the finish log line does not hold the code");
			assertFalse(logs.text().contains(SECRET), "a log line carries the payload text");
			assertFalse(String.valueOf(row.lastError()).contains(SECRET));
		}

		// when
		testClock().advance(Duration.ofDays(1));
		worker.runDue();

		// then
		assertEquals(1, echo.calls().size());
	}

	@Test
	@DisplayName("[jobs/R2-S10] A code that is not upper-case letters, digits and underscores is refused")
	void malformedCodeIsRefused() {
		// given
		List<String> refused = Arrays.asList("lower_case", "HAS SPACE", "1_LEADING_DIGIT", null, "",
				"a sentence holding " + SECRET);

		for (String code : refused) {
			// when
			IllegalArgumentException refusal = assertThrows(IllegalArgumentException.class,
					() -> new PermanentJobFailure("message", code));

			// then
			if (code != null && !code.isEmpty()) {
				assertFalse(String.valueOf(refusal.getMessage()).contains(code), "the message holds the code " + code);
			}
		}
		assertEquals("MAIL_REJECTED", new PermanentJobFailure("message", "MAIL_REJECTED").errorCode());
	}

	/** Runs the job again each time it is due, up to the number of runs; the delays after each failed run, in seconds. */
	private List<Long> delaysUntilEnd(UUID id, int maxRuns) {
		List<Long> delays = new ArrayList<>();
		for (int run = 1; run <= maxRuns; run++) {
			worker.runDue();
			JobRows.Row row = rows.read(id);
			if (!row.status().equals("queued")) {
				break;
			}
			Duration delay = Duration.between(JobRows.micros(Instant.now(clock)), row.runAt());
			delays.add(delay.toSeconds());
			testClock().advance(delay);
		}
		return delays;
	}

	private static boolean hasLine(JobLogCapture logs, UUID id, String type, String outcome) {
		return logs.lines().stream()
				.anyMatch(line -> line.contains(id.toString()) && line.contains(type) && line.contains(outcome));
	}
}
