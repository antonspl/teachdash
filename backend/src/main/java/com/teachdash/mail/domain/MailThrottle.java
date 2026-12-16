package com.teachdash.mail.domain;

import org.springframework.stereotype.Component;

@Component
public class MailThrottle {

	// STUB: pass 2 counts the call and throws 429 RATE_LIMITED for the 6th mail in an hour
	public void check(String to) {
	}
}
