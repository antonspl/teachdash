package com.teachdash.lessons.api.dto;

import com.teachdash.common.validation.CanonicalUuid;

import jakarta.validation.constraints.NotBlank;

public record CopyLessonRequest(
		@NotBlank @CanonicalUuid String sourceLessonId) {
}
