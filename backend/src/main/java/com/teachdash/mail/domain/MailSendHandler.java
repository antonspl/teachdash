package com.teachdash.mail.domain;

import org.springframework.stereotype.Component;

import com.teachdash.jobs.domain.JobContext;
import com.teachdash.jobs.domain.JobHandler;

@Component
public class MailSendHandler implements JobHandler {

	public static final String TYPE = "mail.send";

	private final MailSender sender;
	private final MailProperties properties;

	public MailSendHandler(MailSender sender, MailProperties properties) {
		this.sender = sender;
		this.properties = properties;
	}

	@Override
	public String type() {
		return TYPE;
	}

	@Override
	public boolean erasePayload() {
		return true;
	}

	// STUB: pass 2 throws MailNotConfiguredException when not configured, else sends and maps a permanent failure
	@Override
	public void handle(JobContext ctx) {
	}
}
