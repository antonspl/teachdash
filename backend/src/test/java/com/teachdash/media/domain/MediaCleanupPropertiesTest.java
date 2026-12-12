package com.teachdash.media.domain;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class MediaCleanupPropertiesTest {

	@Test
	@DisplayName("[media-cleanup/R1-S12] A blank grace fails with the property name and the minimum")
	void aBlankGraceNamesTheProperty() {
		// given no grace, as a blank environment variable binds it
		// when the properties are built
		IllegalArgumentException failure = assertThrows(IllegalArgumentException.class,
				() -> new MediaCleanupProperties(null));

		// then the message names the property and the minimum
		assertTrue(failure.getMessage().contains("teachdash.media.cleanup.grace"));
		assertTrue(failure.getMessage().contains("1 day"));
	}
}
