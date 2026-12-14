package com.teachdash.live.domain;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class LiveSessionProperties {

	private final int maxParticipants;

	private final Duration maxDuration;

	LiveSessionProperties(
			@Value("${teachdash.live.max-participants}") int maxParticipants,
			@Value("${teachdash.live.max-duration}") Duration maxDuration) {
		this.maxParticipants = maxParticipants;
		this.maxDuration = maxDuration;
	}

	public int maxParticipants() {
		return maxParticipants;
	}

	public Duration maxDuration() {
		return maxDuration;
	}
}
