package com.teachdash.media.support;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

import com.teachdash.media.domain.DiskFileStorage;

/** Swaps the FileStorage for a recording wrapper; a test autowires RecordingFileStorage to read the writes. */
@TestConfiguration(proxyBeanMethods = false)
public class RecordingStorageConfig {

	@Bean
	@Primary
	RecordingFileStorage recordingStorage(DiskFileStorage real) {
		return new RecordingFileStorage(real);
	}
}
