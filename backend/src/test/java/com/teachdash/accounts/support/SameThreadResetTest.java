package com.teachdash.accounts.support;

import org.springframework.test.context.bean.override.convention.TestBean;

import com.teachdash.accounts.domain.PasswordResetExecutor;

/** Password reset scenarios whose background work runs on the calling thread, so it has run when the 202 arrives. */
public abstract class SameThreadResetTest extends PasswordResetBase {

	@TestBean(name = "passwordResetExecutor", methodName = "sameThread")
	PasswordResetExecutor executor;

	static PasswordResetExecutor sameThread() {
		return Runnable::run;
	}
}
