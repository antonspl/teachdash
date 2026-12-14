package com.teachdash.live.domain;

import java.time.Instant;
import java.util.UUID;

public record LiveStateResponse(
		UUID partId,
		UUID itemId,
		Instant updatedAt) {
}
