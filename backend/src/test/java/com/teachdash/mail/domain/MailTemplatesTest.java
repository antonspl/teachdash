package com.teachdash.mail.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import com.teachdash.mail.support.MailTest;

/** mail R3-S1, R3-S2, R3-S3 and R3-S8: template language, the locale mapping, refusals and one-pass replacement. */
class MailTemplatesTest extends MailTest {

	@Autowired
	private MailTemplates templates;

	@Test
	@DisplayName("[mail/R3-S1] The locale picks the template language and a missing language falls back to en")
	void localePicksTheLanguage() {
		// given
		String helloRu = address("helloru");
		String helloEn = address("helloen");
		String onlyRu = address("onlyru");
		String onlyEn = address("onlyen");

		// when
		enqueueInTransaction(helloRu, "test-hello", MailLocale.RU, Map.of("name", "Анна"));
		enqueueInTransaction(helloEn, "test-hello", MailLocale.EN, Map.of("name", "Anna"));
		enqueueInTransaction(onlyRu, "test-en-only", MailLocale.RU, Map.of("name", "Анна"));
		enqueueInTransaction(onlyEn, "test-en-only", MailLocale.EN, Map.of("name", "Anna"));
		worker.runDue();

		// then
		assertEquals(1, sender.sentTo(helloRu).size());
		assertEquals("Привет от teachdash", sender.sentTo(helloRu).get(0).subject());
		assertTrue(sender.sentTo(helloRu).get(0).body().contains("Здравствуйте, Анна, добро пожаловать."));
		assertEquals(1, sender.sentTo(helloEn).size());
		assertEquals("Hello from teachdash", sender.sentTo(helloEn).get(0).subject());
		assertTrue(sender.sentTo(helloEn).get(0).body().contains("Hi Anna, welcome."));
		assertEquals(1, sender.sentTo(onlyRu).size());
		assertEquals("English only", sender.sentTo(onlyRu).get(0).subject());
		assertTrue(sender.sentTo(onlyRu).get(0).body().contains("Hi Анна, this template has no Russian version."));
		assertEquals(1, sender.sentTo(onlyEn).size());
		assertEquals("English only", sender.sentTo(onlyEn).get(0).subject());
	}

	@Test
	@DisplayName("[mail/R3-S2] MailLocale maps the native language to ru or en")
	void localeMapsNativeLanguage() {
		// when and then
		assertEquals(MailLocale.RU, MailLocale.of("ru"));
		assertEquals(MailLocale.RU, MailLocale.of("RU"));
		assertEquals(MailLocale.RU, MailLocale.of(" ru "));
		assertEquals(MailLocale.EN, MailLocale.of("en"));
		assertEquals(MailLocale.EN, MailLocale.of("de"));
		assertEquals(MailLocale.EN, MailLocale.of("ru-RU"));
		assertEquals(MailLocale.EN, MailLocale.of(""));
		assertEquals(MailLocale.EN, MailLocale.of("   "));
		assertEquals(MailLocale.EN, MailLocale.of(null));
	}

	@Test
	@DisplayName("[mail/R3-S3] An unknown template or a missing parameter is refused and nothing is written")
	void unknownTemplateAndMissingParameterAreRefused() {
		// given
		String to = address("anna");

		// when
		assertThrows(IllegalArgumentException.class,
				() -> enqueueInTransaction(to, "no-such-template", MailLocale.EN, Map.of("name", "Anna")));
		assertThrows(IllegalArgumentException.class,
				() -> enqueueInTransaction(to, "test-hello", MailLocale.EN, Map.of()));
		for (int i = 0; i < 5; i++) {
			enqueueHello(to);
		}

		// then
		assertEquals(5, jobsFor(to).size());
		assertEquals(5, mailJobs().size());
	}

	@Test
	@DisplayName("[mail/R3-S8] Placeholders are replaced in one pass and a body may hold newlines")
	void placeholdersAreReplacedInOnePass() {
		// given
		Map<String, String> chained = Map.of("name", "{link}", "link", "https://teachdash.test/x");
		Map<String, String> literal = Map.of("name", "a {unknown}\nb", "link", "x");

		// when
		MailTemplates.Rendered first = templates.render("test-onepass", MailLocale.EN, chained);
		MailTemplates.Rendered second = templates.render("test-onepass", MailLocale.EN, literal);

		// then
		assertEquals("Hello {link}, https://teachdash.test/x", first.body().strip());
		assertEquals("Hello a {unknown}\nb, x", second.body().strip());
	}
}
