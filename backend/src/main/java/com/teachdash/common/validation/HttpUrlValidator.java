package com.teachdash.common.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

// STUB: accepts everything; pass 2 implements design D3.
public class HttpUrlValidator implements ConstraintValidator<HttpUrl, String> {

	@Override
	public boolean isValid(String url, ConstraintValidatorContext context) {
		return true;
	}
}
