package com.teachdash.jobs.domain;

import java.time.Clock;
import java.time.Instant;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.jobs.persistence.JobRepository;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Adds jobs in the caller's transaction, so a rollback drops them with the rest of the change. */
@Service
public class JobQueue {

	private final JobRepository jobs;
	private final JsonMapper mapper;
	private final Clock clock;

	public JobQueue(JobRepository jobs, JsonMapper mapper, Clock clock) {
		this.jobs = jobs;
		this.mapper = mapper;
		this.clock = clock;
	}

	@Transactional(propagation = Propagation.MANDATORY)
	public UUID enqueue(String type, JsonNode payload, Instant runAt) {
		return enqueue(type, payload, runAt, (String) null);
	}

	@Transactional(propagation = Propagation.MANDATORY)
	public UUID enqueue(String type, JsonNode payload, Instant runAt, String concurrencyKey) {
		UUID id = UUID.randomUUID();
		jobs.insert(id, type, payload, runAt, concurrencyKey, clock.instant());
		return id;
	}

	@Transactional(propagation = Propagation.MANDATORY)
	public UUID enqueue(String type, Object payload, Instant runAt) {
		return enqueue(type, mapper.valueToTree(payload), runAt, (String) null);
	}

	@Transactional(propagation = Propagation.MANDATORY)
	public UUID enqueue(String type, Object payload, Instant runAt, String concurrencyKey) {
		return enqueue(type, mapper.valueToTree(payload), runAt, concurrencyKey);
	}
}
