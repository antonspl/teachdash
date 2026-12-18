package com.teachdash.accounts.api;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.teachdash.accounts.domain.BoundedPasswordResetExecutor;
import com.teachdash.accounts.domain.PasswordResetExecutor;

@Configuration(proxyBeanMethods = false)
class PasswordResetConfig {

	private static final int THREADS = 2;
	private static final int QUEUE_CAPACITY = 100;

	@Bean
	PasswordResetExecutor passwordResetExecutor() {
		return new BoundedPasswordResetExecutor(THREADS, QUEUE_CAPACITY);
	}
}
