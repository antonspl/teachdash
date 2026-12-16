package com.teachdash.jobs.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

/** Two handlers of the type echo, for the second application. */
@TestConfiguration(proxyBeanMethods = false)
public class DuplicateEchoHandlers {

	@Bean
	TestJobHandler firstEcho() {
		return new TestJobHandler("echo");
	}

	@Bean
	TestJobHandler secondEcho() {
		return new TestJobHandler("echo");
	}
}
