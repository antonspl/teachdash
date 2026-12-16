package com.teachdash.mail.domain;

/** One plain-text message handed to the SMTP server. */
public record MailMessage(
		String from,
		String to,
		String subject,
		String body) {
}
