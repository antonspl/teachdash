package com.teachdash.jobs.domain;

/** A Spring bean per job type; delivery is at least once, so handle must be safe to run twice. */
public interface JobHandler {

	String type();

	void handle(JobContext ctx);

	/** True when the payload is replaced by an empty object once the job ends. */
	default boolean erasePayload() {
		return false;
	}
}
