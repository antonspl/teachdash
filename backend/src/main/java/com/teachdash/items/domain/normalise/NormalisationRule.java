package com.teachdash.items.domain.normalise;

/** One language-specific text step of the answer normalisation. */
public interface NormalisationRule {

	String apply(String text);
}
