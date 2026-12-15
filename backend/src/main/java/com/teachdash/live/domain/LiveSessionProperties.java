package com.teachdash.live.domain;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class LiveSessionProperties {

	private final int maxParticipants;

	private final Duration maxDuration;

	private final Duration heartbeat;

	private final int maxStreamsPerUser;

	/** Field values only serve tests that build this class by hand; the properties always win in the application. */
	@Value("${teachdash.live.max-draft-bytes}")
	private int maxDraftBytes = 8192;

	@Value("${teachdash.live.draft-rate}")
	private int draftRate = 60;

	LiveSessionProperties(
			@Value("${teachdash.live.max-participants}") int maxParticipants,
			@Value("${teachdash.live.max-duration}") Duration maxDuration,
			@Value("${teachdash.live.heartbeat}") Duration heartbeat,
			@Value("${teachdash.live.max-streams-per-user}") int maxStreamsPerUser) {
		this.maxParticipants = maxParticipants;
		this.maxDuration = maxDuration;
		this.heartbeat = heartbeat;
		this.maxStreamsPerUser = maxStreamsPerUser;
	}

	public int maxParticipants() {
		return maxParticipants;
	}

	public Duration maxDuration() {
		return maxDuration;
	}

	public Duration heartbeat() {
		return heartbeat;
	}

	public int maxStreamsPerUser() {
		return maxStreamsPerUser;
	}

	public int maxDraftBytes() {
		return maxDraftBytes;
	}

	public int draftRate() {
		return draftRate;
	}
}
