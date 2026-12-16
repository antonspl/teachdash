package com.teachdash.jobs.domain;

import java.time.Instant;
import java.util.UUID;

import org.springframework.stereotype.Service;

import tools.jackson.databind.JsonNode;

@Service
public class JobQueue {

	// STUB: pass 2 adds @Transactional(propagation = MANDATORY) and the insert
	public UUID enqueue(String type, JsonNode payload, Instant runAt) {
		throw new UnsupportedOperationException("STUB");
	}

	// STUB
	public UUID enqueue(String type, JsonNode payload, Instant runAt, String concurrencyKey) {
		throw new UnsupportedOperationException("STUB");
	}

	// STUB
	public UUID enqueue(String type, Object payload, Instant runAt) {
		throw new UnsupportedOperationException("STUB");
	}

	// STUB
	public UUID enqueue(String type, Object payload, Instant runAt, String concurrencyKey) {
		throw new UnsupportedOperationException("STUB");
	}
}
