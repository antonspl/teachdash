package com.teachdash.media.api.dto;

public record LimitsResponse(
		KindLimitResponse image,
		KindLimitResponse audio,
		long usedBytes,
		long quotaBytes) {
}
