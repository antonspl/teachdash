package com.teachdash.sharelinks.api.dto;

import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SharePreviewLessonRequest(
		@NotBlank @Size(max = 64) String token,
		@NotNull UUID lessonId) {

	@Override
	public String toString() {
		return "SharePreviewLessonRequest[]";
	}
}
