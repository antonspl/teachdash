package com.teachdash.items.domain.normalise;

import java.util.List;
import java.util.Map;

import org.springframework.boot.context.properties.ConfigurationProperties;

// STUB: pass 2 adds the validation of rule names and locale tags and the shipped defaults.
@ConfigurationProperties("teachdash.answers.normalisation")
public record AnswerNormalisationProperties(Map<String, LanguageSettings> languages) {

	public record LanguageSettings(String locale, List<String> rules) {
	}
}
