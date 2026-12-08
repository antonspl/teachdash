package com.teachdash.items.domain.normalise;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.normalise.AnswerNormalisationProperties.LanguageSettings;

@Component
public class AnswerNormaliser {

	private final AnswerNormalisationProperties properties;
	private final NormalisationRules registry;

	public AnswerNormaliser(AnswerNormalisationProperties properties, NormalisationRules registry) {
		this.properties = properties;
		this.registry = registry;
	}

	/** Builds the normalisation of one course; the target language may be null. */
	public CourseNormalisation forLanguages(String instructionLanguage, String targetLanguage) {
		LanguageSettings instruction = properties.languages().get(instructionLanguage);
		LanguageSettings target = targetLanguage == null ? null : properties.languages().get(targetLanguage);

		Set<String> names = new HashSet<>();
		if (instruction != null) {
			names.addAll(instruction.rules());
		}
		if (target != null) {
			names.addAll(target.rules());
		}
		boolean decimalComma = names.contains(NormalisationRules.DECIMAL_COMMA);
		List<NormalisationRule> rules = registry.ordered(names);

		return new CourseNormalisation(rules, decimalComma, locale(instruction, target));
	}

	private static Locale locale(LanguageSettings instruction, LanguageSettings target) {
		if (target != null && target.locale() != null) {
			return Locale.forLanguageTag(target.locale());
		}
		if (instruction != null && instruction.locale() != null) {
			return Locale.forLanguageTag(instruction.locale());
		}
		return Locale.ROOT;
	}
}
