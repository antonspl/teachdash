package com.teachdash.items.domain.image;

import com.teachdash.common.validation.CanonicalUuid;
import com.teachdash.common.validation.NotBlankIfPresent;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ImagePayload(
		@NotBlank @CanonicalUuid String mediaId,
		@NotBlankIfPresent @Size(max = 1000) String caption,
		@NotBlankIfPresent @Size(max = 300) String alt) {
}
