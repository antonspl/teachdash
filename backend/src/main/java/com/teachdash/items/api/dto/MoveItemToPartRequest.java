package com.teachdash.items.api.dto;

import java.math.BigInteger;

import com.teachdash.common.validation.CanonicalUuid;

import jakarta.validation.constraints.NotBlank;

public record MoveItemToPartRequest(
		@NotBlank @CanonicalUuid String targetCourseId,
		@NotBlank @CanonicalUuid String targetLessonId,
		@NotBlank @CanonicalUuid String targetPartId,
		BigInteger position) {
}
