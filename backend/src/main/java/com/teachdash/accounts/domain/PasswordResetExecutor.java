package com.teachdash.accounts.domain;

import java.util.concurrent.RejectedExecutionException;

/**
 * Runs the account work of a password reset request after the answer is sent. Not a {@link java.util.concurrent.Executor}:
 * such a bean would make Spring Boot drop its own application task executor.
 */
public interface PasswordResetExecutor {

	/** @throws RejectedExecutionException when the task is not accepted */
	void execute(Runnable task);
}
