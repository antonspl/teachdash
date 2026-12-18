package com.teachdash.accounts.api;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.teachdash.accounts.domain.PasswordResetExecutor;

@Configuration(proxyBeanMethods = false)
class PasswordResetConfig {

	// STUB: pass 2 replaces it with a small pool with a bounded queue (design D1)
	@Bean
	PasswordResetExecutor passwordResetExecutor() {
		return Runnable::run;
	}
}
