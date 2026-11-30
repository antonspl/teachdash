package com.teachdash.media.domain;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "teachdash.media.cleanup.enabled", havingValue = "true", matchIfMissing = true)
class MediaCleanupJob {

	private final MediaCleanupService service;

	MediaCleanupJob(MediaCleanupService service) {
		this.service = service;
	}

	@Scheduled(cron = "${teachdash.media.cleanup.cron:0 0 3 * * *}", zone = "UTC")
	void run() {
		service.run();
	}
}
