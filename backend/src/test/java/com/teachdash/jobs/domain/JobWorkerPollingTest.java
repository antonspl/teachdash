package com.teachdash.jobs.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.time.Instant;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.jobs.support.JobRows;
import com.teachdash.jobs.support.JobTest;
import com.teachdash.jobs.support.TestJobHandler;

/** jobs R1-S9: its own application context, with the polling worker on; closed after the class so it stops polling. */
@TestPropertySource(properties = {
		"teachdash.jobs.worker.enabled=true",
		"teachdash.jobs.threads=2",
		"teachdash.jobs.poll-interval=100ms",
})
@DirtiesContext
class JobWorkerPollingTest extends JobTest {

	@Test
	@DisplayName("[jobs/R1-S9] The polling worker claims at most its free threads and runs jobs off the polling thread")
	void pollingWorkerClaimsAtMostItsFreeThreads() {
		// given
		many.blocking();
		for (int i = 0; i < 5; i++) {
			rows.insert(JobRows.job("many").runAt(Instant.now(clock).minusSeconds(60 - i)));
		}

		// when
		await("two jobs running", () -> rows.count("many", "running") >= 2);
		pause(java.time.Duration.ofSeconds(1));

		// then
		assertEquals(2, rows.count("many", "running"));
		assertEquals(3, rows.count("many", "queued"));
		assertFalse(many.calls().isEmpty());
		for (TestJobHandler.Call call : many.calls()) {
			assertFalse(call.threadName().startsWith("scheduling-"),
					"the handler ran on the polling thread: " + call.threadName());
		}
		many.releaseAll();
		await("all five done", () -> rows.count("many", "done") == 5);
		assertEquals(5, many.calls().size());
	}
}
