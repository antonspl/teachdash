package com.teachdash.items.domain.link;

import com.teachdash.common.validation.HttpUrl;
import com.teachdash.common.validation.NotBlankIfPresent;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LinkPayload(
		@NotBlank @Size(max = 2000) @HttpUrl String url,
		@NotBlank @Size(max = 200) String title,
		@NotBlankIfPresent @Size(max = 1000) String note) {
}
