package com.teachdash.items.domain.video;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class YoutubeVideoUrlValidator implements ConstraintValidator<YoutubeVideoUrl, String> {

	@Override
	public boolean isValid(String url, ConstraintValidatorContext context) {
		// STUB: accepts everything, replaced in pass 2
		return true;
	}
}
