package com.teachdash.mail.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSenderImpl;

import com.teachdash.mail.support.MailLogCapture;

import ch.qos.logback.classic.Level;

/** mail R1-S4 and R1-S5: the start-up warning and the SMTP authentication switch. */
class MailConfigTest {

	private static final String SENDER = "noreply@teachdash.test";

	@Test
	@DisplayName("[mail/R1-S4] Start-up logs one WARN when mail is not configured and none when it is")
	void startUpWarnsOnlyWhenNotConfigured() {
		try (MailLogCapture logs = new MailLogCapture()) {
			// given
			MailConfig notConfigured = new MailConfig(new MailProperties(SENDER, "", null));
			MailConfig configured = new MailConfig(new MailProperties(SENDER, "smtp.example.com", null));

			// when
			notConfigured.checkConfigured();
			List<String> afterFirst = logs.messages(Level.WARN, "MailConfig");
			configured.checkConfigured();
			List<String> afterSecond = logs.messages(Level.WARN, "MailConfig");

			// then
			assertEquals(1, afterFirst.size());
			assertFalse(afterFirst.get(0).contains(SENDER));
			assertFalse(afterFirst.get(0).contains("@"));
			assertEquals(afterFirst, afterSecond);
		}
	}

	@Test
	@DisplayName("[mail/R1-S5] SMTP authentication is switched on only when a username is set")
	void authenticationOnlyWithUsername() {
		// given
		MailConfig config = new MailConfig(new MailProperties(SENDER, "smtp.example.com", null));
		JavaMailSenderImpl withUser = new JavaMailSenderImpl();
		withUser.setUsername("resend");
		JavaMailSenderImpl blankUser = new JavaMailSenderImpl();
		blankUser.setUsername("  ");
		JavaMailSenderImpl noUser = new JavaMailSenderImpl();

		// when
		config.applyAuth(withUser);
		config.applyAuth(blankUser);
		config.applyAuth(noUser);

		// then
		assertEquals("true", withUser.getJavaMailProperties().getProperty("mail.smtp.auth"));
		assertNotEquals("true", blankUser.getJavaMailProperties().getProperty("mail.smtp.auth"));
		assertNotEquals("true", noUser.getJavaMailProperties().getProperty("mail.smtp.auth"));
		assertTrue(withUser.getJavaMailProperties().containsKey("mail.smtp.auth"));
	}
}
