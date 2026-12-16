package com.teachdash.support;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.context.annotation.Primary;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailSendException;
import org.springframework.stereotype.Component;

import com.teachdash.mail.domain.MailMessage;
import com.teachdash.mail.domain.MailSender;

/**
 * The mail sender of every backend test: it keeps what it was given and fails the way a test tells it, per
 * recipient. A temporary failure is a connection error, a permanent one an authentication error, so the real
 * classifier decides what the queue does.
 */
@Primary
@Component
public class RecordingMailSender implements MailSender {

	private static final int ALWAYS = Integer.MAX_VALUE;

	private final List<MailMessage> sent = new ArrayList<>();
	private final List<String> attempts = new ArrayList<>();
	private final Map<String, Integer> temporaryFailures = new HashMap<>();
	private final Map<String, String> permanentFailures = new HashMap<>();
	private final Map<String, String> failureTexts = new HashMap<>();

	@Override
	public synchronized void send(MailMessage message) {
		attempts.add(message.to());
		String text = failureTexts.getOrDefault(message.to(), "mail failure");
		if (permanentFailures.containsKey(message.to())) {
			throw new MailAuthenticationException(text);
		}
		int left = temporaryFailures.getOrDefault(message.to(), 0);
		if (left > 0) {
			temporaryFailures.put(message.to(), left == ALWAYS ? ALWAYS : left - 1);
			throw new MailSendException(text);
		}
		sent.add(message);
	}

	/** Every send to the recipient fails with a temporary error. */
	public synchronized void failTemporarily(String to) {
		temporaryFailures.put(to, ALWAYS);
	}

	/** The next sends to the recipient fail with a temporary error, then they succeed. */
	public synchronized void failTemporarily(String to, int times) {
		temporaryFailures.put(to, times);
	}

	/** Every send to the recipient fails with a permanent error. */
	public synchronized void failPermanently(String to) {
		permanentFailures.put(to, "mail failure");
	}

	/** The message the exceptions for the recipient carry; it must never reach a log or a stored error. */
	public synchronized void failureText(String to, String text) {
		failureTexts.put(to, text);
	}

	/** The messages that were sent successfully, in order. */
	public synchronized List<MailMessage> sent() {
		return List.copyOf(sent);
	}

	public synchronized List<MailMessage> sentTo(String to) {
		return sent.stream().filter(message -> message.to().equals(to)).toList();
	}

	/** How many times the sender was called for the recipient, failed or not. */
	public synchronized long callsTo(String to) {
		return attempts.stream().filter(to::equals).count();
	}

	public synchronized long calls() {
		return attempts.size();
	}

	public synchronized void reset() {
		sent.clear();
		attempts.clear();
		temporaryFailures.clear();
		permanentFailures.clear();
		failureTexts.clear();
	}
}
