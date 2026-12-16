package com.teachdash.jobs.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

/** The handlers of the job tests; the limits of their types are set in {@link JobTest}. */
@TestConfiguration(proxyBeanMethods = false)
public class JobTestConfig {

	/** Plain type with the default limits. */
	@Bean
	TestJobHandler echo() {
		return new TestJobHandler("echo");
	}

	/** Type whose limit is raised so many jobs run at once. */
	@Bean
	TestJobHandler many() {
		return new TestJobHandler("many");
	}

	/** Type with the default limit of 4 running jobs. */
	@Bean
	TestJobHandler capped() {
		return new TestJobHandler("capped");
	}

	/** Type limited to 1 running job. */
	@Bean
	TestJobHandler single() {
		return new TestJobHandler("single");
	}

	/** Type limited to 1 running job per concurrency key. */
	@Bean
	TestJobHandler keyed() {
		return new TestJobHandler("keyed");
	}

	/** Type whose handler asks for the payload to be erased. */
	@Bean
	TestJobHandler erasing() {
		return new TestJobHandler("erasing", true);
	}
}
