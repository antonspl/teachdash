package com.teachdash.mail.domain;

import java.util.Map;

import org.springframework.stereotype.Service;

@Service
public class MailService {

	// STUB: pass 2 validates, renders, throttles and writes one mail.send job in the caller's transaction
	public void enqueue(String to, String template, MailLocale locale, Map<String, String> params) {
	}
}
