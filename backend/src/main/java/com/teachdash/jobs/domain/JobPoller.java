package com.teachdash.jobs.domain;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.SynchronousQueue;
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
	private final int threads;
	private final ThreadPoolExecutor executor;
	private final AtomicInteger inFlight = new AtomicInteger();
	private final AtomicInteger threadNumber = new AtomicInteger();
	private Instant lastHousekeeping = Instant.MIN;

	JobPoller(JobWorker worker, JobProperties properties, Clock clock) {
		this.worker = worker;
		this.clock = clock;
		this.threads = properties.threads();
		this.executor = new ThreadPoolExecutor(threads, threads, 0, TimeUnit.SECONDS, new SynchronousQueue<>(),
				runnable -> new Thread(runnable, "job-worker-" + threadNumber.incrementAndGet()));
	}

	@Scheduled(fixedDelayString = "${teachdash.jobs.poll-interval:1s}")
	void poll() {
		try {
			runHousekeepingWhenDue();
			int free = threads - inFlight.get();
			if (free <= 0) {
				return;
			}
			List<ClaimedJob> claimed = worker.claim(free);
			for (ClaimedJob job : claimed) {
				inFlight.incrementAndGet();
				executor.execute(() -> {
					try {
						worker.execute(job);
					}
					catch (RuntimeException e) {
						log.error("Job {} of type {} could not be finished: {}", job.id(), job.type(),
								e.getClass().getSimpleName());
					}
					finally {
						inFlight.decrementAndGet();
					}
				});
			}
		}
		catch (RuntimeException e) {
			log.error("Job polling failed: {}", e.getClass().getSimpleName());
		}
	}

	private void runHousekeepingWhenDue() {
		Instant now = clock.instant();
		if (Duration.between(lastHousekeeping, now).compareTo(HOUSEKEEPING_EVERY) >= 0) {
			lastHousekeeping = now;
			worker.housekeeping();
		}
	}

	/** Stops taking jobs and gives the running ones a short time; a job cut off is recovered by its lease. */
	@PreDestroy
	void shutdown() throws InterruptedException {
		executor.shutdown();
		if (!executor.awaitTermination(SHUTDOWN_WAIT.toSeconds(), TimeUnit.SECONDS)) {
			executor.shutdownNow();
		}
	}
}
