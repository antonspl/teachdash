package com.teachdash.items.domain.image;

import java.util.Optional;
import java.util.UUID;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class CanonicalUuidValidator implements ConstraintValidator<CanonicalUuid, String> {

	@Override
	public boolean isValid(String value, ConstraintValidatorContext context) {
		if (value == null || value.isBlank()) {
			return true;
		}
		return parse(value).isPresent();
	}

	/** UUID.fromString accepts short forms such as "1-1-1-1-1"; comparing with the parsed text rejects them. */
	public static Optional<UUID> parse(String value) {
		try {
			UUID parsed = UUID.fromString(value);
			return parsed.toString().equals(value) ? Optional.of(parsed) : Optional.empty();
		}
		catch (IllegalArgumentException e) {
			return Optional.empty();
		}
	}
}
