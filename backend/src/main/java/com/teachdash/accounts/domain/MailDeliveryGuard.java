package com.teachdash.accounts.domain;

import org.springframework.beans.factory.annotation.Value;

// STUB: checks nothing and is not yet a component, so the application does not load it; becomes the start-up guard that refuses response mode with an https APP_BASE_URL
public class MailDeliveryGuard {

	MailDeliveryGuard(MailDeliveryProperties properties, @Value("${APP_BASE_URL}") String baseUrl) {
	}
}
