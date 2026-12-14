package com.teachdash.live.domain;

import java.time.Instant;
import java.util.UUID;

/** Published inside the end transaction, only by the call that set the end time. */
public record LiveSessionEnded(
		UUID sessionId,
		Instant endedAt) {
}
