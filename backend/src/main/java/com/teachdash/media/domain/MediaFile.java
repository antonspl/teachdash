package com.teachdash.media.domain;

import java.time.Instant;
import java.util.UUID;

public record MediaFile(
		UUID id,
		UUID teacherId,
		UUID studentId,
		String kind,
		String contentType,
		long sizeBytes,
		String sha256,
		String storageKey,
		Instant createdAt) {
}
