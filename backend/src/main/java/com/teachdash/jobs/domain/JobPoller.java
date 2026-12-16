package com.teachdash.jobs.domain;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.Semaphore;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import jakarta.annotation.PreDestroy;

/**
 * The polling loop: claims at most its free threads and hands each job to a bounded executor, so a long job never
 * blocks polling. Off in tests with {@code teachdash.jobs.worker.enabled=false}.
 */
@Component
@ConditionalOnProperty(name = "teachdash.jobs.worker.enabled", havingValue = "true", matchIfMissing = true)
class JobPoller {

	private static final Logger log = LoggerFactory.getLogger(JobPoller.class);

	private static final Duration HOUSEKEEPING_EVERY = Duration.ofMinutes(1);

	private static final Duration SHUTDOWN_WAIT = Duration.ofSeconds(10);

	private final JobWorker worker;
	private final Clock clock;
	private final ThreadPoolExecutor executor;
	private final Semaphore freeThreads;
	private final AtomicInteger threadNumber = new AtomicInteger();
	private Instant lastHousekeeping = Instant.MIN;

	JobPoller(JobWorker worker, JobProperties properties, Clock clock) {
		this.worker = worker;
		this.clock = clock;
		int threads = properties.threads();
		this.freeThreads = new Semaphore(threads);
		this.executor = new ThreadPoolExecutor(threads, threads, 0, TimeUnit.SECONDS, new LinkedBlockingQueue<>(),
				runnable -> new Thread(runnable, "job-worker-" + threadNumber.incrementAndGet()));
	}

	// The bean name is the one @EnableConfigurationProperties gives, so the validated value is used.
	@Scheduled(fixedDelayString = "#{@'teachdash.jobs-com.teachdash.jobs.domain.JobProperties'.pollInterval().toMillis()}")
	void poll() {
		runHousekeepingWhenDue();
		try {
			int free = freeThreads.availablePermits();
			if (free <= 0) {
				return;
			}
			List<ClaimedJob> claimed = worker.claim(free);
			for (ClaimedJob job : claimed) {
				submitSafely(job);
			}
		}
		catch (RuntimeException e) {
			log.error("Job polling failed: {}", e.getClass().getSimpleName());
		}
	}

	private void submitSafely(ClaimedJob job) {
		try {
			submit(job);
		}
		catch (RuntimeException e) {
			log.error("Job of type {} could not be submitted: {}", job.type(), e.getClass().getSimpleName());
		}
	}

	/** Only the polling thread takes permits, so the permits counted before the claim are still there. */
	private void submit(ClaimedJob job) {
		if (!freeThreads.tryAcquire()) {
			worker.giveBack(job);
			return;
		}
		try {
			executor.execute(() -> run(job));
		}
		catch (RejectedExecutionException e) {
			freeThreads.release();
			worker.giveBack(job);
		}
	}

	private void run(ClaimedJob job) {
		try {
			worker.execute(job);
		}
		catch (Throwable e) {
			log.error("Job {} of type {} could not be finished: {}", job.id(), job.type(),
					e.getClass().getSimpleName());
			if (e instanceof VirtualMachineError) {
				throw e;
			}
		}
		finally {
			freeThreads.release();
		}
	}

	private void runHousekeepingWhenDue() {
		Instant now = clock.instant();
		if (Duration.between(lastHousekeeping, now).compareTo(HOUSEKEEPING_EVERY) >= 0) {
			lastHousekeeping = now;
			try {
				worker.housekeeping();
			}
			catch (RuntimeException e) {
				log.error("Job housekeeping failed: {}", e.getClass().getSimpleName());
			}
		}
	}

	/**
	 * Stops taking jobs and gives the running ones a short time; a handler still running is not
	 * interrupted and is recovered by its lease.
	 */
	@PreDestroy
	void shutdown() throws InterruptedException {
		executor.shutdown();
		if (!executor.awaitTermination(SHUTDOWN_WAIT.toSeconds(), TimeUnit.SECONDS)) {
			log.warn("{} job handlers are still running at shutdown, their leases will expire",
					executor.getActiveCount());
		}
	}
}
