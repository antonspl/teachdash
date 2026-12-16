package com.teachdash.jobs.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.AdditionalAnswers;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;

import com.teachdash.jobs.persistence.JobRepository;
import com.teachdash.jobs.support.JobRows;
import com.teachdash.jobs.support.JobTest;

import io.micrometer.core.instrument.MeterRegistry;
import tools.jackson.databind.json.JsonMapper;

/** Guard tests: one failing step does not drop the jobs already claimed; and unknown-type running jobs. */
class JobPartialFailureTest extends JobTest {

	@Autowired
	private JobHandlers jobHandlers;

	@Autowired
	private JobProperties properties;

	@Autowired
	private JsonMapper mapper;

	@Autowired
	private MeterRegistry meters;

	private JobWorker workerOn(JobRepository repo) {
		return new JobWorker(repo, jobHandlers, properties, clock, mapper, meters);
	}

	@Test
	@DisplayName("A failing claim of one type keeps the jobs claimed for the other types")
	void failingClaimOfOneTypeKeepsOtherClaims() {
		// given
		UUID capped = rows.insert(JobRows.job("capped"));
		UUID echoJob = rows.insert(JobRows.job("echo"));
		UUID manyJob = rows.insert(JobRows.job("many"));
		JobRepository spy = Mockito.mock(JobRepository.class, AdditionalAnswers.delegatesTo(repository));
		Mockito.doThrow(new IllegalStateException("db down")).when(spy)
				.claim(eq("echo"), anyInt(), anyInt(), anyInt(), any(), anyBoolean(), any());

		// when
		List<ClaimedJob> claimed = workerOn(spy).claim(10);

		// then
		assertEquals(2, claimed.size());
		assertEquals("running", statusOf(capped));
		assertEquals("running", statusOf(manyJob));
		assertEquals("queued", statusOf(echoJob));
	}

	@Test
	@DisplayName("A job whose result cannot be stored does not stop the rest of its batch")
	void failingStoreDoesNotStopTheBatch() {
		// given
		rows.insert(JobRows.job("echo"));
		rows.insert(JobRows.job("echo"));
		JobRepository spy = Mockito.mock(JobRepository.class, AdditionalAnswers.delegatesTo(repository));
		Mockito.doThrow(new IllegalStateException("db down"))
				.doAnswer(AdditionalAnswers.delegatesTo(repository)).when(spy)
				.markDone(any(), any(), any(), anyBoolean());

		// when
		workerOn(spy).runDue();

		// then
		assertEquals(2, echo.calls().size());
		assertEquals(1, rows.count("echo", "done"));
	}

	@Test
	@DisplayName("A failing give-back does not stop the other claimed jobs from being given back")
	void failingGiveBackDoesNotStopTheRest() throws Exception {
		// given
		rows.insert(JobRows.job("echo"));
		rows.insert(JobRows.job("echo"));
		List<ClaimedJob> claimed = worker.claim(2);
		JobWorker spyWorker = Mockito.spy(worker);
		Mockito.doReturn(claimed).when(spyWorker).claim(anyInt());
		Mockito.doThrow(new IllegalStateException("db down")).doNothing().when(spyWorker).giveBack(any());
		JobPoller poller = new JobPoller(spyWorker, properties, clock);
		poller.shutdown();

		// when
		poller.poll();

		// then
		Mockito.verify(spyWorker, Mockito.times(2)).giveBack(any());
	}

	@Test
	@DisplayName("A running job of an unknown type with an expired lease is failed with its payload kept")
	void expiredRunningJobOfUnknownTypeIsFailed() {
		// given
		Instant now = Instant.now(clock);
		UUID id = rows.insert(JobRows.job("gone").status("running").attempts(1).payload("{\"a\":1}")
				.lockedUntil(now.minusSeconds(60)));
		UUID inLease = rows.insert(JobRows.job("gone").status("running").attempts(1).lockedUntil(now.plusSeconds(60)));

		// when
		worker.runDue();

		// then
		JobRows.Row row = rows.read(id);
		assertEquals("failed", row.status());
		assertEquals("UNKNOWN_TYPE", row.lastError());
		assertNull(row.lockedUntil());
		assertEquals(json("{\"a\":1}"), row.payload());
		assertEquals("running", statusOf(inLease));
	}
}
