package com.teachdash.mail.domain;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import com.teachdash.jobs.domain.JobContext;
import com.teachdash.jobs.domain.JobHandler;

import tools.jackson.databind.JsonNode;

@Component
public class MailSendHandler implements JobHandler {

	public static final String TYPE = "mail.send";

	private static final Logger log = LoggerFactory.getLogger(MailSendHandler.class);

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

	@Override
	public void handle(JobContext ctx) {
		JsonNode payload = ctx.payload();
		String template = payload.path("template").asString("");
		if (!properties.configured()) {
			log.warn("Mail job {} ({}) fails: mail is not configured", ctx.jobId(), template);
			throw new MailNotConfiguredException();
		}
		MailMessage message = new MailMessage(properties.from(), payload.path("to").asString(""),
				payload.path("subject").asString(""), payload.path("body").asString(""));
		try {
			sender.send(message);
		}
		catch (RuntimeException e) {
			if (MailFailureClassifier.isPermanent(e)) {
				log.warn("Mail job {} ({}) rejected: {}", ctx.jobId(), template, e.getClass().getName());
				throw new MailRejectedException();
			}
			log.warn("Mail job {} ({}) failed temporarily: {}", ctx.jobId(), template, e.getClass().getName());
			throw e;
		}
		log.info("Mail job {} ({}) sent", ctx.jobId(), template);
	}
}
