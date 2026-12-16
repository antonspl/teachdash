package com.teachdash.mail.domain;

/** Hands one message to the mail server; an unchecked exception tells {@link MailFailureClassifier} what failed. */
public interface MailSender {

	void send(MailMessage message);
}
