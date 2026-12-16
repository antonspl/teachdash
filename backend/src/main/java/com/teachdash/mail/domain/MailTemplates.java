package com.teachdash.mail.domain;

import java.util.Map;

import org.springframework.stereotype.Component;

@Component
public class MailTemplates {

	public record Rendered(
			String subject,
			String body) {
	}

	// STUB: pass 2 loads mail/<template>.<lang>.txt and replaces the placeholders in one pass
	public Rendered render(String template, MailLocale locale, Map<String, String> params) {
		return new Rendered("", "");
	}
}
