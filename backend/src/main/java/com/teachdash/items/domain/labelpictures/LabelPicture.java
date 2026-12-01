package com.teachdash.items.domain.labelpictures;

import com.teachdash.common.validation.CanonicalUuid;
import com.teachdash.common.validation.NotBlankIfPresent;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LabelPicture(
		@NotBlank @CanonicalUuid String mediaId,
		@NotBlank @Size(max = LabelPicturesPayload.MAX_LABEL_LENGTH) String label,
		@NotBlankIfPresent @Size(max = LabelPicturesPayload.MAX_ALT_LENGTH) String alt) {
}
