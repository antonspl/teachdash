package com.teachdash.jobs.persistence;

import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Repository;

import tools.jackson.databind.JsonNode;

@Repository
public class JobRepository {

	// STUB
	public Optional<JsonNode> findProgress(UUID jobId) {
		throw new UnsupportedOperationException("STUB");
	}
}
