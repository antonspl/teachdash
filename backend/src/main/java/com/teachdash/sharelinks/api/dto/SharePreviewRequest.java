package com.teachdash.sharelinks.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SharePreviewRequest(
		@NotBlank @Size(max = 64) String token) {

	@Override
	public String toString() {
		return "SharePreviewRequest[]";
	}
}
