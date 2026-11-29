package com.teachdash.common.validation;

import java.lang.annotation.Documented;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;

import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.ElementType.PARAMETER;
import static java.lang.annotation.ElementType.RECORD_COMPONENT;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

/** An http or https URL (design D3). Null and blank are valid; the other constraints report them. */
@Documented
@Constraint(validatedBy = HttpUrlValidator.class)
@Target({ FIELD, PARAMETER, RECORD_COMPONENT })
@Retention(RUNTIME)
public @interface HttpUrl {

	String message() default "not an http or https URL";

	Class<?>[] groups() default {};

	Class<? extends Payload>[] payload() default {};
}
