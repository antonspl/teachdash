package com.teachdash.mail.domain;

import java.nio.charset.StandardCharsets;

import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;

@Component
public class SmtpMailSender implements MailSender {

	private final JavaMailSender mailSender;

	public SmtpMailSender(JavaMailSender mailSender) {
		this.mailSender = mailSender;
	}

	@Override
	public void send(MailMessage message) {
		mailSender.send(mime -> {
			MimeMessageHelper helper = new MimeMessageHelper(mime, StandardCharsets.UTF_8.name());
			helper.setFrom(message.from());
			helper.setTo(message.to());
			helper.setSubject(message.subject());
			helper.setText(message.body(), false);
		});
	}
}
