package com.teachdash.jobs.domain;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.json.JsonMapper;

/** Guard tests of the polling loop with a mocked worker; not spec scenarios. */
class JobPollerGuardTest {

	private static final Duration LIMIT = Duration.ofSeconds(5);

	private JobWorker worker;
	private JobPoller poller;

	@BeforeEach
	void setUp() {
		worker = mock(JobWorker.class);
		poller = new JobPoller(worker, new JobProperties(1, Duration.ofSeconds(1), null, null, null),
				Clock.systemUTC());
	}

	@AfterEach
	void tearDown() throws InterruptedException {
		poller.shutdown();
	}

	@Test
	@DisplayName("A failing housekeeping does not stop the claim of the same poll")
	void failingHousekeepingDoesNotStopClaim() {
		// given
		doThrow(new IllegalStateException("database is down")).when(worker).housekeeping();
		when(worker.claim(anyInt())).thenReturn(List.of());

		// when
		poller.poll();

		// then
		verify(worker).housekeeping();
		verify(worker).claim(1);
	}

	@Test
	@DisplayName("A thread is freed after a job ends with an Error that kills the thread")
	void permitIsFreedAfterVirtualMachineError() {
		// given
		ClaimedJob job = job();
		AtomicInteger claims = new AtomicInteger();
		when(worker.claim(anyInt())).thenAnswer(invocation -> claims.getAndIncrement() == 0 ? List.of(job) : List.of());
		doThrow(new StackOverflowError()).when(worker).execute(job);

		// when
		poller.poll();
		pollUntil(() -> claims.get() >= 2);

		// then
		assertTrue(claims.get() >= 2);
	}

	@Test
	@DisplayName("A thread is freed after a job ends with an exception the worker did not settle")
	void permitIsFreedAfterRuntimeException() {
		// given
		ClaimedJob job = job();
		AtomicInteger claims = new AtomicInteger();
		when(worker.claim(anyInt())).thenAnswer(invocation -> claims.getAndIncrement() == 0 ? List.of(job) : List.of());
		doThrow(new IllegalStateException("database is down")).when(worker).execute(job);

		// when
		poller.poll();
		pollUntil(() -> claims.get() >= 2);

		// then
		assertTrue(claims.get() >= 2);
	}

	@Test
	@DisplayName("A claimed job the executor rejects is given back")
	void rejectedJobIsGivenBack() throws InterruptedException {
		// given
		ClaimedJob job = job();
		when(worker.claim(anyInt())).thenReturn(List.of(job));
		poller.shutdown();

		// when
		poller.poll();

		// then
		verify(worker).giveBack(job);
	}

	private void pollUntil(java.util.function.BooleanSupplier done) {
		long deadline = System.nanoTime() + LIMIT.toNanos();
		while (!done.getAsBoolean()) {
			if (System.nanoTime() > deadline) {
				throw new AssertionError("The thread was not freed");
			}
			poller.poll();
			try {
				Thread.sleep(20);
			}
			catch (InterruptedException e) {
				Thread.currentThread().interrupt();
				throw new AssertionError(e);
			}
		}
	}

	private static ClaimedJob job() {
		return new ClaimedJob(UUID.randomUUID(), "echo", JsonMapper.builder().build().readTree("{}"), null, 1, 5, null,
				Instant.now());
	}
}
