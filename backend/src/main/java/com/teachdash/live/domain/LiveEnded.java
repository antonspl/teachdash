package com.teachdash.live.domain;

import java.time.Instant;
import java.util.UUID;

/** The payload of the ended event. */
public record LiveEnded(
		UUID sessionId,
		Instant endedAt) {
}
