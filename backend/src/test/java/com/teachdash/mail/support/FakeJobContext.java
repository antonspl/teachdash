package com.teachdash.mail.support;

import java.time.Duration;
import java.util.UUID;

import com.teachdash.jobs.domain.JobContext;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The context a handler gets from the worker, for a test that runs a handler by hand. */
public final class FakeJobContext implements JobContext {

	private final UUID jobId = UUID.randomUUID();
	private final JsonNode payload;

	public FakeJobContext(JsonNode payload) {
		this.payload = payload;
	}

	@Override
	public UUID jobId() {
		return jobId;
	}

	@Override
	public int attempt() {
		return 1;
	}

	@Override
	public int maxAttempts() {
		return 5;
	}

	@Override
	public JsonNode payload() {
		return payload;
	}

	@Override
	public JsonNode progress() {
		return JsonMapper.builder().build().createObjectNode();
	}

	@Override
	public void setProgress(JsonNode progress) {
	}

	@Override
	public void extendLease() {
	}

	@Override
	public void extendLease(Duration lease) {
	}
}
