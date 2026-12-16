package com.teachdash.mail.domain;

import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
public class SmtpMailSender implements MailSender {

	private final JavaMailSender mailSender;

	public SmtpMailSender(JavaMailSender mailSender) {
		this.mailSender = mailSender;
	}

	// STUB: pass 2 sends the message through the JavaMailSender
	@Override
	public void send(MailMessage message) {
	}
}
