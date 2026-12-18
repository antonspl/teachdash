package com.teachdash.jobs.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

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

	@Test
	@DisplayName("Shutdown does not interrupt a running handler")
	void shutdownDoesNotInterruptRunningHandler() throws InterruptedException {
		// given
		ClaimedJob job = job();
		CountDownLatch entered = new CountDownLatch(1);
		CountDownLatch release = new CountDownLatch(1);
		AtomicReference<String> outcome = new AtomicReference<>();
		when(worker.claim(anyInt())).thenReturn(List.of(job)).thenReturn(List.of());
		doAnswer(invocation -> {
			entered.countDown();
			try {
				release.await(30, TimeUnit.SECONDS);
				outcome.set("finished");
			}
			catch (InterruptedException e) {
				outcome.set("interrupted");
			}
			return null;
		}).when(worker).execute(job);
		poller.poll();
		assertTrue(entered.await(LIMIT.toSeconds(), TimeUnit.SECONDS));

		// when
		Thread shutdown = new Thread(() -> {
			try {
				poller.shutdown();
			}
			catch (InterruptedException e) {
				Thread.currentThread().interrupt();
			}
		});
		try {
			shutdown.start();
			awaitWaiting(shutdown);
			Thread.sleep(300);

			// then
			assertNull(outcome.get());
		}
		finally {
			release.countDown();
			shutdown.join(LIMIT.toMillis());
		}
		assertFalse(shutdown.isAlive(), "shutdown did not return after the handler finished");
		assertEquals("finished", outcome.get());
	}

	/** Waits until the thread waits for the handlers: shutdown was entered and is blocked on the running handler. */
	private static void awaitWaiting(Thread thread) throws InterruptedException {
		long deadline = System.nanoTime() + LIMIT.toNanos();
		while (thread.getState() != Thread.State.TIMED_WAITING && thread.getState() != Thread.State.WAITING) {
			if (System.nanoTime() > deadline || thread.getState() == Thread.State.TERMINATED) {
				throw new AssertionError("shutdown did not wait for the handler, state " + thread.getState());
			}
			Thread.sleep(5);
		}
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
