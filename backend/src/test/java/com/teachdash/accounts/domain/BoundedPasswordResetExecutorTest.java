package com.teachdash.accounts.domain;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class BoundedPasswordResetExecutorTest {

	@Test
	@DisplayName("A task beyond the pool and the queue is rejected, and held work runs on a password-reset thread")
	void aTaskBeyondThePoolAndTheQueueIsRejected() throws InterruptedException {
		// given one thread and a queue of one, with the first task held on a latch
		CountDownLatch started = new CountDownLatch(1);
		CountDownLatch release = new CountDownLatch(1);
		AtomicReference<String> threadName = new AtomicReference<>();
		try (BoundedPasswordResetExecutor executor = new BoundedPasswordResetExecutor(1, 1)) {
			executor.execute(() -> {
				threadName.set(Thread.currentThread().getName());
				started.countDown();
				awaitQuietly(release);
			});
			assertTrue(started.await(5, TimeUnit.SECONDS));
			executor.execute(() -> {
			});

			// when a third task is submitted
			// then it is rejected
			assertThrows(RejectedExecutionException.class, () -> executor.execute(() -> {
			}));
			// and the held task ran on a pool thread
			assertTrue(threadName.get().startsWith("password-reset-"), threadName.get());
			assertFalse(Thread.currentThread().getName().startsWith("password-reset-"));
			release.countDown();
		}
	}

	private static void awaitQuietly(CountDownLatch latch) {
		try {
			latch.await(5, TimeUnit.SECONDS);
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
		}
	}
}
