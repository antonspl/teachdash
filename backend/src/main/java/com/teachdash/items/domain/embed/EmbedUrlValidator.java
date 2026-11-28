package com.teachdash.items.domain.embed;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

// STUB: accepts everything (tasks 3.1)
public class EmbedUrlValidator implements ConstraintValidator<EmbedUrl, String> {

	@Override
	public boolean isValid(String url, ConstraintValidatorContext context) {
		return true;
	}
}
