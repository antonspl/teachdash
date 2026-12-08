package com.teachdash.items.domain.normalise;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("teachdash.answers.normalisation")
public record AnswerNormalisationProperties(Map<String, LanguageSettings> languages) {

	private static final String PREFIX = "teachdash.answers.normalisation.languages.";

	public AnswerNormalisationProperties {
		languages = languages == null ? Map.of() : Map.copyOf(languages);
		for (Map.Entry<String, LanguageSettings> entry : languages.entrySet()) {
			validate(entry.getKey(), entry.getValue());
		}
	}

	private static void validate(String code, LanguageSettings settings) {
		for (String rule : settings.rules()) {
			if (!NormalisationRules.isShippedName(rule)) {
				throw new IllegalArgumentException(
						PREFIX + code + ".rules: unknown rule '" + rule + "'");
			}
		}
		if (settings.locale() != null) {
			try {
				new Locale.Builder().setLanguageTag(settings.locale());
			} catch (RuntimeException e) {
				throw new IllegalArgumentException(
						PREFIX + code + ".locale: not a well-formed language tag", e);
			}
		}
	}

	public record LanguageSettings(String locale, List<String> rules) {

		public LanguageSettings {
			rules = rules == null ? List.of() : List.copyOf(rules);
		}
	}
}
