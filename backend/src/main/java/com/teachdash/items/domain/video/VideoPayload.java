package com.teachdash.items.domain.video;

import com.teachdash.common.validation.HttpUrl;
import com.teachdash.common.validation.NotBlankIfPresent;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record VideoPayload(
		@NotBlank @Size(max = 2000) @HttpUrl @YoutubeVideoUrl String url,
		@NotBlankIfPresent @Size(max = 200) String title) {
}
