package com.teachdash.items.domain.embed;

import com.teachdash.common.validation.HttpUrl;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record EmbedPayload(
		@NotBlank @Size(max = 2000) @HttpUrl @EmbedUrl String url,
		@NotBlank @Size(max = 200) String title) {
}
