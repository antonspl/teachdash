package com.teachdash.items.domain.normalise;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;

import com.teachdash.items.domain.normalise.AnswerNormalisationProperties.LanguageSettings;

/** answers R5-S1 to R5-S3: the binding of the settings, no database. */
class AnswerNormalisationPropertiesTest {

	@Configuration(proxyBeanMethods = false)
	@EnableConfigurationProperties(AnswerNormalisationProperties.class)
	static class Config {
	}

	private final ApplicationContextRunner runner = new ApplicationContextRunner()
			.withInitializer(new ConfigDataApplicationContextInitializer())
			.withUserConfiguration(Config.class);

	private static String causes(Throwable failure) {
		StringBuilder messages = new StringBuilder();
		for (Throwable t = failure; t != null; t = t.getCause()) {
			messages.append(t.getMessage()).append('\n');
		}
		return messages.toString();
	}

	@Test
	@DisplayName("[answers/R5-S1] The shipped configuration gives en no rules and ru three")
	void theShippedConfigurationGivesEnNoRulesAndRuThree() {
		// given the application started with the shipped configuration
		// when the bound normalisation settings are read
		runner.run(context -> {
			assertTrue(context.getStartupFailure() == null);
			var languages = context.getBean(AnswerNormalisationProperties.class).languages();
			assertNotNull(languages);

			// then language en has the locale en and no rules
			LanguageSettings en = languages.get("en");
			assertNotNull(en);
			assertEquals("en", en.locale());
			assertTrue(en.rules() == null || en.rules().isEmpty());
			// and language ru has the locale ru and the rules yo-fold, strip-stress and decimal-comma
			LanguageSettings ru = languages.get("ru");
			assertNotNull(ru);
			assertEquals("ru", ru.locale());
			assertEquals(List.of("yo-fold", "strip-stress", "decimal-comma"), ru.rules());
			// and no other language has an entry
			assertEquals(Set.of("en", "ru"), languages.keySet());
		});
	}

	@Test
	@DisplayName("[answers/R5-S2] An unknown rule name stops the start")
	void anUnknownRuleNameStopsTheStart() {
		// given the configuration teachdash.answers.normalisation.languages.ru.rules=yo-fold,no-such-rule
		// when the settings are bound at startup
		runner.withPropertyValues("teachdash.answers.normalisation.languages.ru.rules=yo-fold,no-such-rule")
				.run(context -> {
					// then the binding fails and a message in its cause chain names the key and the rule
					Throwable failure = context.getStartupFailure();
					assertNotNull(failure);
					String messages = causes(failure);
					assertTrue(messages.contains("teachdash.answers.normalisation.languages.ru.rules"), messages);
					assertTrue(messages.contains("no-such-rule"), messages);
				});
	}

	@Test
	@DisplayName("[answers/R5-S3] A malformed locale stops the start")
	void aMalformedLocaleStopsTheStart() {
		// given the configuration teachdash.answers.normalisation.languages.ru.locale=not a locale!
		// when the settings are bound at startup
		runner.withPropertyValues("teachdash.answers.normalisation.languages.ru.locale=not a locale!").run(context -> {
			// then the binding fails and a message in its cause chain names the key
			Throwable failure = context.getStartupFailure();
			assertNotNull(failure);
			String messages = causes(failure);
			assertTrue(messages.contains("teachdash.answers.normalisation.languages.ru.locale"), messages);
		});
	}
}
