package com.teachdash.items.domain.photo;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PhotoAnswerPayload(
		@NotBlank @Size(max = PhotoAnswerPayload.MAX_PROMPT_LENGTH) String prompt,
		@NotNull @Min(PhotoAnswerPayload.MIN_PHOTOS) @Max(PhotoAnswerPayload.MAX_PHOTOS) Integer maxPhotos) {

	static final int MAX_PROMPT_LENGTH = 20000;

	static final int MIN_PHOTOS = 1;

	static final int MAX_PHOTOS = 5;
}
