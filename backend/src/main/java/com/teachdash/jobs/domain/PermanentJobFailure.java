package com.teachdash.jobs.domain;

import java.util.regex.Pattern;

/** Thrown by a handler to fail the job at once, with no retry. */
public class PermanentJobFailure extends RuntimeException {

	private static final Pattern CODE_PATTERN = Pattern.compile("[A-Z][A-Z0-9_]*");

	private final String errorCode;

	public PermanentJobFailure(String message) {
		super(message);
		this.errorCode = null;
	}

	/** The code is stored in {@code jobs.last_error} instead of the class name; it must be a fixed constant. */
	public PermanentJobFailure(String message, String errorCode) {
		super(message);
		if (errorCode == null || !CODE_PATTERN.matcher(errorCode).matches()) {
			throw new IllegalArgumentException("The error code must match " + CODE_PATTERN.pattern());
		}
		this.errorCode = errorCode;
	}

	public final String errorCode() {
		return errorCode;
	}
}
