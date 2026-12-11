package com.teachdash.sharelinks.api.dto;

import com.teachdash.common.validation.Normalize;
import com.teachdash.common.validation.Title;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ShareCopyCourseRequest(
		@NotBlank @Size(max = 64) String token,
		@Title String title) {

	public ShareCopyCourseRequest {
		title = Normalize.name(title);
	}

	@Override
	public String toString() {
		return "ShareCopyCourseRequest[]";
	}
}
