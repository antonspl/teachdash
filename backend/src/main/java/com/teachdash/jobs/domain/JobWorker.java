package com.teachdash.jobs.domain;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.teachdash.jobs.persistence.JobRepository;

import io.micrometer.core.instrument.MeterRegistry;
import tools.jackson.databind.json.JsonMapper;

/** Claims due jobs and runs their handlers; the polling loop in {@link JobPoller} drives the same methods. */
@Service
public class JobWorker {

	private static final Logger log = LoggerFactory.getLogger(JobWorker.class);

	private static final Duration RETENTION = Duration.ofDays(14);

	private static final Duration FIRST_RETRY_DELAY = Duration.ofSeconds(30);

	private static final Duration MAX_RETRY_DELAY = Duration.ofHours(1);

	/** 30 s * 2^7 is already above the cap, so a larger exponent changes nothing and cannot overflow. */
	private static final int MAX_EXPONENT = 7;

	private final JobRepository jobs;
	private final JobHandlers handlers;
	private final JobProperties properties;
	private final Clock clock;
	private final JsonMapper mapper;
	private final MeterRegistry meters;
	private final AtomicInteger rotation = new AtomicInteger();

	public JobWorker(
			JobRepository jobs,
			JobHandlers handlers,
			JobProperties properties,
			Clock clock,
			JsonMapper mapper,
			MeterRegistry meters) {
		this.jobs = jobs;
		this.handlers = handlers;
		this.properties = properties;
		this.clock = clock;
		this.mapper = mapper;
		this.meters = meters;
	}

	/** Claims and runs due jobs on the calling thread, a batch of at most the thread count at a time, until none is due. */
	public void runDue() {
		List<ClaimedJob> batch = claim(properties.threads());
		while (!batch.isEmpty()) {
			for (ClaimedJob job : batch) {
				try {
					if (job.lockedUntil().isBefore(clock.instant())) {
						giveBack(job);
						continue;
					}
					execute(job);
				}
				catch (RuntimeException e) {
					log.error("Job of type {} could not be finished: {}", job.type(), e.getClass().getSimpleName());
				}
			}
			batch = claim(properties.threads());
		}
	}

	/** Deletes the jobs that finished more than 14 days ago. */
	public void housekeeping() {
		jobs.deleteFinishedBefore(clock.instant().minus(RETENTION));
	}

	/** Fails due jobs of unknown types, then claims up to {@code limit} jobs across the handled types. */
	List<ClaimedJob> claim(int limit) {
		Instant now = clock.instant();
		int unknown = jobs.failUnknownTypes(handlers.types(), now);
		count("unknown", "failed", unknown);
		List<ClaimedJob> claimed = new ArrayList<>();
		List<String> types = handlers.types().stream().sorted().toList();
		int start = types.isEmpty() ? 0 : Math.floorMod(rotation.getAndIncrement(), types.size());
		for (int i = 0; i < types.size(); i++) {
			String type = types.get((start + i) % types.size());
			int free = limit - claimed.size();
			if (free <= 0) {
				break;
			}
			ClaimResult result;
			try {
				result = jobs.claim(type, free, properties.typeLimit(type), properties.keyLimit(type),
						properties.leaseOf(type), handlers.find(type).erasePayload(), now);
			}
			catch (RuntimeException e) {
				log.error("Claiming jobs of type {} failed: {}", type, e.getClass().getSimpleName());
				continue;
			}
			count(type, "failed", result.leaseExpired());
			claimed.addAll(result.claimed());
		}
		return claimed;
	}

	/** Runs the handler of a claimed job and stores the outcome, unless the claim was lost meanwhile. */
	void execute(ClaimedJob job) {
		JobHandler handler = handlers.find(job.type());
		JobRun run = new JobRun(job, jobs, properties, clock, mapper);
		try {
			handler.handle(run);
		}
		catch (Exception e) {
			handleFailure(job, run, handler, e);
			return;
		}
		catch (Error e) {
			log.error("Job {} of type {} failed with {}", job.id(), job.type(), e.getClass().getSimpleName());
			handleFailure(job, run, handler, e);
			if (e instanceof VirtualMachineError) {
				throw e;
			}
			return;
		}
		boolean stored = jobs.markDone(job.id(), run.token(), clock.instant(), handler.erasePayload());
		finish(job, "done", stored);
	}

	/** Gives a claimed job back unrun, for example when no thread could take it. */
	void giveBack(ClaimedJob job) {
		boolean stored = jobs.release(job.id(), job.lockedUntil());
		log.warn("Job {} of type {} was given back unrun, stored: {}", job.id(), job.type(), stored);
	}

	private void handleFailure(ClaimedJob job, JobRun run, JobHandler handler, Throwable failure) {
		String error = failure instanceof PermanentJobFailure permanentFailure && permanentFailure.errorCode() != null
				? permanentFailure.errorCode()
				: failure.getClass().getSimpleName();
		Instant now = clock.instant();
		boolean permanent = failure instanceof PermanentJobFailure || job.attempts() >= job.maxAttempts();
		boolean stored;
		String outcome;
		if (permanent) {
			outcome = "failed";
			stored = jobs.markFailed(job.id(), run.token(), now, error, handler.erasePayload());
		}
		else {
			outcome = "retry";
			stored = jobs.markRetry(job.id(), run.token(), now.plus(retryDelay(job.attempts())), error);
		}
		finish(job, outcome, stored, error);
	}

	private void finish(ClaimedJob job, String outcome, boolean stored) {
		finish(job, outcome, stored, null);
	}

	private void finish(ClaimedJob job, String outcome, boolean stored, String error) {
		if (!stored) {
			log.warn("Job {} of type {} lost its claim, the result {} was discarded", job.id(), job.type(), outcome);
			return;
		}
		count(job.type(), outcome, 1);
		if (error == null) {
			log.info("Job {} of type {} finished: {}", job.id(), job.type(), outcome);
		}
		else {
			log.info("Job {} of type {} finished: {} ({})", job.id(), job.type(), outcome, error);
		}
	}

	private static Duration retryDelay(int attempts) {
		int exponent = Math.min(Math.max(attempts - 1, 0), MAX_EXPONENT);
		Duration delay = FIRST_RETRY_DELAY.multipliedBy(1L << exponent);
		return delay.compareTo(MAX_RETRY_DELAY) > 0 ? MAX_RETRY_DELAY : delay;
	}

	private void count(String type, String outcome, int amount) {
		if (amount > 0) {
			meters.counter("jobs.finished", "type", type, "outcome", outcome).increment(amount);
		}
	}
}
