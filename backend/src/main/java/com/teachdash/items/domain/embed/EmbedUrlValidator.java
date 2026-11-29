package com.teachdash.items.domain.embed;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class EmbedUrlValidator implements ConstraintValidator<EmbedUrl, String> {

	@Override
	public boolean isValid(String url, ConstraintValidatorContext context) {
		if (url == null || url.isBlank()) {
			return true;
		}
		return EmbedUrlParser.parse(url).isPresent();
	}
}
