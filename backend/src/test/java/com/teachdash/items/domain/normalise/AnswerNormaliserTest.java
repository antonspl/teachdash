package com.teachdash.items.domain.normalise;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.items.domain.normalise.AnswerNormalisationProperties.LanguageSettings;

/** Unit tests of the normaliser (tasks 3.2); the scenarios are covered through the submit endpoint. */
class AnswerNormaliserTest {

	private static final AnswerNormalisationProperties SHIPPED = new AnswerNormalisationProperties(Map.of(
			"en", new LanguageSettings("en", List.of()),
			"ru", new LanguageSettings("ru", List.of("yo-fold", "strip-stress", "decimal-comma"))));

	private final AnswerNormaliser normaliser = new AnswerNormaliser(SHIPPED, NormalisationRules.standard());
	private final CourseNormalisation en = normaliser.forLanguages("en", null);
	private final CourseNormalisation ru = normaliser.forLanguages("ru", null);

	@Test
	@DisplayName("Normalising twice gives the same as normalising once")
	void idempotentOnAMixOfCharacters() {
		// given strings mixing the characters the steps act on
		String[] samples = {
				"   Don’t​  “GO”. ! ", "Straße?!", "Ёлка за́мок…",
				"-1,000 and +0,5 .", "9,807.", "12,345,678", "é", "İstanbul", "a — b − c",
				".", "?!", "…", " ", "​", "   ", "", "5-3,5 50,5%", "1,000 ! .", "x­ y﻿", "!  .  x . ! .",
				"\u0435\u00AD\u0308", "\u0435\u200B\u0308", "a\u200B\u0301",
				"\u0435\u0301\u0308\u043B\u043A\u0430", "\u0415\u0301\u0308\u043B\u043A\u0430",
				"\u0451\u0308", "\u0435\u0308\u0308", "\u0451\u0308\u043B\u043A\u0430", "\u03AA\u0301", "\u0390",
				"\u0451\u0323\u0308", "\u0435\u0323\u0308", "\u0435\u0308\u0323\u0308", "\u0451\u0301\u0323\u0308",
				"\u0435\u0323\u0301\u0308", "\u0435\u0308\u0323\u0301\u0308\u0308", "\u0415\u0323\u0308\u0308"
		};
		for (CourseNormalisation course : List.of(en, ru)) {
			for (String sample : samples) {
				// when
				String once = course.normalise(sample);
				// then
				assertEquals(once, course.normalise(once),
						"not idempotent for: " + sample.codePoints().boxed().toList());
			}
		}
	}

	@Test
	@DisplayName("A diaeresis after e across other combining marks folds away and the other marks stay")
	void diaeresisAcrossOtherMarksFolds() {
		// given e or yo with a dot below and a diaeresis, in different mark orders, with and without stress
		String plain = ru.normalise("\u0435\u0323");
		// when and then each equals the e with the dot below
		for (String sample : List.of("\u0451\u0323\u0308", "\u0435\u0323\u0308", "\u0435\u0308\u0323\u0308",
				"\u0451\u0301\u0323\u0308", "\u0435\u0323\u0301\u0308", "\u0435\u0308\u0323\u0301\u0308\u0308")) {
			assertEquals(plain, ru.normalise(sample), "for: " + sample.codePoints().boxed().toList());
		}
	}

	@Test
	@DisplayName("A stress mark between the letter and the diaeresis still folds yo")
	void stressMarkBeforeDiaeresisFoldsYo() {
		// given the diaeresis separated from its letter by a stress mark, lower and upper case
		String lower = "\u0435\u0301\u0308\u043B\u043A\u0430";
		String upper = "\u0415\u0301\u0308\u043B\u043A\u0430";
		// when and then both equal the plain accepted answer
		for (String sample : List.of(lower, upper)) {
			assertEquals(ru.normalise("\u0451\u043B\u043A\u0430"), ru.normalise(sample));
			assertEquals(ru.normalise("\u0435\u043B\u043A\u0430"), ru.normalise(sample));
		}
	}

	@Test
	@DisplayName("A repeated diaeresis after yo still folds to the plain letter")
	void repeatedDiaeresisFoldsYo() {
		// given yo followed by one more diaeresis, and e followed by two
		String yoDiaeresis = "\u0451\u0308\u043B\u043A\u0430";
		String eTwoDiaeresis = "\u0435\u0308\u0308\u043B\u043A\u0430";
		// when and then both equal the plain accepted answer
		for (String sample : List.of(yoDiaeresis, eTwoDiaeresis)) {
			assertEquals(ru.normalise("\u0451\u043B\u043A\u0430"), ru.normalise(sample));
		}
	}

	@Test
	@DisplayName("Canonically equal text is equal in a course without rules")
	void nfcAfterFoldWithoutRules() {
		// given a Greek answer that case folding decomposes, and its precomposed form
		String accepted = "\u0390";
		String answer = "\u03AA\u0301";
		// when and then they are equal and the result is stable
		assertEquals(en.normalise(accepted), en.normalise(answer));
		assertEquals(en.normalise(answer), en.normalise(en.normalise(answer)));
	}

	@Test
	@DisplayName("The worst-case strings are answered within 5 seconds")
	void worstCasesAreFast() {
		// given
		String commas = "1,".repeat(100);
		String nbsp = " ".repeat(200);
		String digitsThenComma = "1".repeat(199) + ",";
		for (String input : List.of(commas, nbsp, digitsThenComma, "1".repeat(200))) {
			// when and then
			assertTimeoutPreemptively(Duration.ofSeconds(5), () -> en.normalise(input));
			assertTimeoutPreemptively(Duration.ofSeconds(5), () -> ru.normalise(input));
		}
	}

	@Test
	@DisplayName("The rule order is fixed by the registry, not by the configuration")
	void ruleOrderIsFixedByTheRegistry() {
		// given a registry of two rules that do not commute: A turns a into b, B turns b into c
		LinkedHashMap<String, NormalisationRule> rules = new LinkedHashMap<>();
		rules.put("yo-fold", text -> text.replace('a', 'b'));
		rules.put("strip-stress", text -> text.replace('b', 'c'));
		NormalisationRules registry = new NormalisationRules(rules);
		var configured = new AnswerNormalisationProperties(Map.of(
				"xx", new LanguageSettings(null, List.of("strip-stress", "yo-fold")),
				"yy", new LanguageSettings(null, List.of("yo-fold", "strip-stress"))));

		// when
		AnswerNormaliser custom = new AnswerNormaliser(configured, registry);

		// then both config orders give the registry order: a -> b -> c
		assertEquals("c", custom.forLanguages("xx", null).normalise("a"));
		assertEquals("c", custom.forLanguages("yy", null).normalise("a"));
	}

	@Test
	@DisplayName("The locale is the target locale, then the instruction locale, then ROOT")
	void localeSelection() {
		// given a Turkish language, an English one and one without a locale
		var configured = new AnswerNormalisationProperties(Map.of(
				"tr", new LanguageSettings("tr", List.of()),
				"en", new LanguageSettings("en", List.of()),
				"xx", new LanguageSettings(null, List.of())));
		AnswerNormaliser custom = new AnswerNormaliser(configured, NormalisationRules.standard());

		// when and then the target locale wins
		assertEquals("\u0131", custom.forLanguages("en", "tr").normalise("I"));
		assertEquals("i", custom.forLanguages("en", "tr").normalise("\u0130"));
		// the instruction locale is used without a target
		assertEquals("\u0131", custom.forLanguages("tr", null).normalise("I"));
		// a target without a locale falls through to the instruction locale
		assertEquals("\u0131", custom.forLanguages("tr", "xx").normalise("I"));
		// no locale at all gives ROOT, and an English target beats a Turkish instruction language
		assertEquals("i", custom.forLanguages("xx", null).normalise("I"));
		assertEquals("i", custom.forLanguages("tr", "en").normalise("I"));
	}

	@Test
	@DisplayName("The thousands guard is on without decimal-comma and off with it")
	void thousandsTable() {
		// given the table of design 6, guard on (en)
		assertEquals("1,000", en.normalise("1,000"));
		assertEquals("-1,000", en.normalise("-1,000"));
		assertEquals("+1,000", en.normalise("+1,000"));
		assertEquals("0.500", en.normalise("0,500"));
		assertEquals("1.5000", en.normalise("1,5000"));
		assertEquals("1.000", en.normalise("1.000"));
		assertEquals("12,345,678", en.normalise("12,345,678"));
		assertEquals("12.345.678", en.normalise("12.345.678"));
		assertEquals("9,807", en.normalise("9,807"));
		assertEquals("0.5", en.normalise("0,5"));
		assertEquals("-0.5", en.normalise("-0,5"));
		assertEquals("+0.5", en.normalise("+0,5"));
		assertNotEquals(en.normalise("+0,5"), en.normalise("-0,5"));
		assertEquals("-0.5", en.normalise("−0,5"));
		assertEquals("50,5%", en.normalise("50,5%"));
		assertEquals("3,5°c", en.normalise("3,5°C"));
		assertEquals("5-3,5", en.normalise("5-3,5"));
		assertEquals("pi is 2.72", en.normalise("pi is 2,72"));

		// when the guard is off (ru)
		assertEquals("1.000", ru.normalise("1,000"));
		assertEquals("-1.000", ru.normalise("-1,000"));
		assertEquals("9.807", ru.normalise("9,807"));
		assertEquals("12,345,678", ru.normalise("12,345,678"));
		assertEquals("-0.5", ru.normalise("-0,5"));

		// then either language without the guard switches it off for the course
		assertEquals("9.807", normaliser.forLanguages("en", "ru").normalise("9,807"));
		assertEquals("9.807", normaliser.forLanguages("ru", "en").normalise("9,807"));
		assertEquals("9,807", normaliser.forLanguages("en", "en").normalise("9,807"));
	}

	@Test
	@DisplayName("A step never turns a non-empty string into an empty one")
	void neverEmpties() {
		// given accepted answers made only of punctuation or invisible characters
		for (String input : List.of(".", "?!", "…", "!  .", " ", "​", "   ", "́")) {
			// when
			String result = ru.normalise(input);
			// then
			assertNotEquals("", result, "emptied: " + input.codePoints().boxed().toList());
		}
		assertEquals(".", en.normalise("."));
		assertEquals("?!", en.normalise("?!"));
		assertEquals(" ", en.normalise(" "));
		assertEquals("", en.normalise(""));
	}
}
