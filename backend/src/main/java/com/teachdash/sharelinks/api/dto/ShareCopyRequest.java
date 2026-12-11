package com.teachdash.sharelinks.api.dto;

import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ShareCopyRequest(
		@NotBlank @Size(max = 64) String token,
		@NotNull UUID lessonId,
		@NotNull UUID targetCourseId) {

	@Override
	public String toString() {
		return "ShareCopyRequest[]";
	}
}
