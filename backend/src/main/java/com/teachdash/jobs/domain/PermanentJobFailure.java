package com.teachdash.jobs.domain;

/** Thrown by a handler to fail the job at once, with no retry. */
public class PermanentJobFailure extends RuntimeException {

	public PermanentJobFailure(String message) {
		super(message);
	}

	// STUB: stores nothing; the worker ignores the code
	public PermanentJobFailure(String message, String errorCode) {
		super(message);
	}

	// STUB: always null
	public String errorCode() {
		return null;
	}
}
