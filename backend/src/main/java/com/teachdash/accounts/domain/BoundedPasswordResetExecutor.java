package com.teachdash.accounts.domain;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/** A small fixed pool with a bounded queue; a task that does not fit is rejected. Queued tasks are lost on close. */
public final class BoundedPasswordResetExecutor implements PasswordResetExecutor, AutoCloseable {

	private final ThreadPoolExecutor pool;

	public BoundedPasswordResetExecutor(int threads, int queueCapacity) {
		AtomicInteger counter = new AtomicInteger();
		ThreadFactory factory = task -> {
			Thread thread = new Thread(task, "password-reset-" + counter.incrementAndGet());
			thread.setDaemon(true);
			return thread;
		};
		this.pool = new ThreadPoolExecutor(
				threads,
				threads,
				0L,
				TimeUnit.MILLISECONDS,
				new ArrayBlockingQueue<>(queueCapacity),
				factory);
	}

	@Override
	public void execute(Runnable task) {
		pool.execute(task);
	}

	@Override
	public void close() {
		pool.shutdownNow();
	}
}
