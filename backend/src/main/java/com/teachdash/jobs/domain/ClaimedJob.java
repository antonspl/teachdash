package com.teachdash.jobs.domain;

import java.time.Instant;
import java.util.UUID;

import tools.jackson.databind.JsonNode;

/** A job taken by a claim; {@code lockedUntil} is the token that guards its result. */
public record ClaimedJob(
		UUID id,
		String type,
		JsonNode payload,
		JsonNode progress,
		int attempts,
		int maxAttempts,
		String concurrencyKey,
		Instant lockedUntil) {
}
