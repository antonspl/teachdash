package com.teachdash.common.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class MinCodePointsValidator implements ConstraintValidator<MinCodePoints, String> {

	private int min;

	@Override
	public void initialize(MinCodePoints constraint) {
		this.min = constraint.value();
	}

	@Override
	public boolean isValid(String value, ConstraintValidatorContext context) {
		return value == null || value.codePointCount(0, value.length()) >= min;
	}
}
