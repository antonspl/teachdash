package com.teachdash.mail.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;

/** mail R1-S5 on the real bean: the context's JavaMailSenderImpl gets mail.smtp.auth when a username is set. */
@TestPropertySource(properties = { "spring.mail.username=resend", "spring.mail.password=test-password" })
class MailSmtpAuthWiringTest extends ApiTest {

	@Autowired
	private JavaMailSenderImpl javaMailSender;

	@Test
	@DisplayName("[mail/R1-S5] SMTP authentication is switched on only when a username is set")
	void contextSenderAuthenticatesWithUsername() {
		// then
		assertEquals("true", javaMailSender.getJavaMailProperties().getProperty("mail.smtp.auth"));
	}
}
