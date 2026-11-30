package com.teachdash.items.domain.audio;

import com.teachdash.common.validation.NotBlankIfPresent;
import com.teachdash.items.domain.image.CanonicalUuid;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AudioPayload(
		@NotBlank @CanonicalUuid String mediaId,
		@NotBlankIfPresent @Size(max = 20000) String script,
		Boolean scriptHidden) {
}
