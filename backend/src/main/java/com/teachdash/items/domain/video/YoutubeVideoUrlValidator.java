package com.teachdash.items.domain.video;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class YoutubeVideoUrlValidator implements ConstraintValidator<YoutubeVideoUrl, String> {

	@Override
	public boolean isValid(String url, ConstraintValidatorContext context) {
		if (url == null || url.isBlank()) {
			return true;
		}
		return YoutubeUrlParser.parse(url).isPresent();
	}
}
