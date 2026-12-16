package com.teachdash.jobs.domain;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import com.teachdash.jobs.persistence.JobRepository;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The context of one run of a job; the token moves on every lease extension. */
class JobRun implements JobContext {

	private static final Logger log = LoggerFactory.getLogger(JobRun.class);

	private final ClaimedJob job;
	private final JobRepository jobs;
	private final JobProperties properties;
	private final Clock clock;
	private final JsonNode emptyProgress;
	private volatile JsonNode progress;
	private volatile Instant token;

	JobRun(ClaimedJob job, JobRepository jobs, JobProperties properties, Clock clock, JsonMapper mapper) {
		this.job = job;
		this.jobs = jobs;
		this.properties = properties;
		this.clock = clock;
		this.emptyProgress = mapper.createObjectNode();
		this.progress = job.progress() == null ? emptyProgress : job.progress();
		this.token = job.lockedUntil();
	}

	ClaimedJob job() {
		return job;
	}

	/** The token a finishing update must match. */
	Instant token() {
		return token;
	}

	@Override
	public UUID jobId() {
		return job.id();
	}

	@Override
	public int attempt() {
		return job.attempts();
	}

	@Override
	public int maxAttempts() {
		return job.maxAttempts();
	}

	@Override
	public JsonNode payload() {
		return job.payload();
	}

	@Override
	public JsonNode progress() {
		return progress;
	}

	@Override
	public void setProgress(JsonNode progress) {
		if (progress == null) {
			throw new IllegalArgumentException("progress must not be null");
		}
		if (jobs.setProgress(job.id(), token, progress, clock.instant())) {
			this.progress = progress;
		}
		else {
			logLost("progress");
		}
	}

	@Override
	public void extendLease() {
		extendLease(properties.leaseOf(job.type()));
	}

	@Override
	public void extendLease(Duration lease) {
		if (lease == null || lease.isZero() || lease.isNegative()) {
			throw new IllegalArgumentException("lease must be positive, got " + lease);
		}
		Instant next = clock.instant().plus(lease);
		Instant stored = jobs.extendLease(job.id(), token, next, clock.instant());
		if (stored != null) {
			token = stored;
		}
		else {
			logLost("lease");
		}
	}

	private void logLost(String what) {
		log.warn("Job {} of type {} lost its claim, the {} update was discarded", job.id(), job.type(), what);
	}
}
