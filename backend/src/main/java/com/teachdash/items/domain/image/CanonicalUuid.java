package com.teachdash.items.domain.image;

import java.lang.annotation.Documented;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;

import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.ElementType.PARAMETER;
import static java.lang.annotation.ElementType.RECORD_COMPONENT;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

/** A lowercase, hyphenated, 36-character UUID. Null and blank are valid; the other constraints report them. */
@Documented
@Constraint(validatedBy = CanonicalUuidValidator.class)
@Target({ FIELD, PARAMETER, RECORD_COMPONENT })
@Retention(RUNTIME)
public @interface CanonicalUuid {

	String message() default "not a canonical UUID";

	Class<?>[] groups() default {};

	Class<? extends Payload>[] payload() default {};
}
