package com.teachdash.media.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.teachdash.media.domain.MediaFile;
import com.teachdash.media.persistence.MediaFileRepository;

/** Swaps the MediaFileRepository for one whose insert throws, to leave bytes without a row. */
@TestConfiguration(proxyBeanMethods = false)
public class FailingInsertRepositoryConfig {

	@Bean
	@Primary
	MediaFileRepository failingInsertRepository(JdbcClient jdbc) {
		return new MediaFileRepository(jdbc) {

			@Override
			public void insert(MediaFile file) {
				throw new IllegalStateException("Simulated insert failure");
			}
		};
	}
}
