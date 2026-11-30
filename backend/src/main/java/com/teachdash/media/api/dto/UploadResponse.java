package com.teachdash.media.api.dto;

import java.util.UUID;

public record UploadResponse(
		UUID id,
		String kind,
		String contentType,
		long sizeBytes) {
}
