package com.teachdash.items.domain.video;

import java.lang.annotation.Documented;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;

import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.ElementType.PARAMETER;
import static java.lang.annotation.ElementType.RECORD_COMPONENT;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

/** A url of exactly one YouTube video. Null and blank are valid; the other constraints report them. */
@Documented
@Constraint(validatedBy = YoutubeVideoUrlValidator.class)
@Target({ FIELD, PARAMETER, RECORD_COMPONENT })
@Retention(RUNTIME)
public @interface YoutubeVideoUrl {

	String message() default "not a YouTube video url";

	Class<?>[] groups() default {};

	Class<? extends Payload>[] payload() default {};
}
