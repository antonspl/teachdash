package com.teachdash.live.domain;

import java.time.Instant;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonRawValue;

public record LiveDraftResponse(
		UUID itemId,
		@JsonRawValue String answer,
		Instant updatedAt) {
}
