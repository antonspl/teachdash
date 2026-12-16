package com.teachdash.mail.domain;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.mail.javamail.JavaMailSenderImpl;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(MailProperties.class)
public class MailConfig {

	private static final Logger log = LoggerFactory.getLogger(MailConfig.class);

	private final MailProperties properties;

	public MailConfig(MailProperties properties) {
		this.properties = properties;
	}

	// STUB: pass 2 logs one WARN when the mail is not configured
	public void checkConfigured() {
	}

	// STUB: pass 2 sets mail.smtp.auth=true only when the sender has a non-blank username
	public void applyAuth(JavaMailSenderImpl sender) {
	}
}
