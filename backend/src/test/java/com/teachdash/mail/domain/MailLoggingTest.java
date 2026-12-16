package com.teachdash.mail.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import com.teachdash.common.ApiException;
import com.teachdash.jobs.support.JobRows;
import com.teachdash.mail.support.MailLogCapture;
import com.teachdash.mail.support.MailTest;

import io.micrometer.core.instrument.Meter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Tag;

/** mail R3-S6: nothing sensitive in a log line, a metric tag or last_error. */
class MailLoggingTest extends MailTest {

	private static final String TOKEN = "secret-token-123";
	private static final String LINK = "https://teachdash.test/set-password?t=" + TOKEN;

	@Autowired
	private MeterRegistry meters;

	@Test
	@DisplayName("[mail/R3-S6] No log line, metric tag or last_error carries the address, subject, body, link or parameters")
	void nothingSensitiveIsLogged() {
		try (MailLogCapture logs = new MailLogCapture()) {
			// given
			String sends = address("anna.secret");
			String retried = address("ben.secret");
			String rejected = address("carl.secret");
			String throttled = address("dina.secret");
			for (String to : List.of(retried, rejected)) {
				sender.failureText(to, "smtp refused " + to + " " + LINK);
			}
			sender.failTemporarily(retried);
			sender.failPermanently(rejected);
			Map<String, String> params = Map.of("link", LINK);

			// when
			for (String to : List.of(sends, retried, rejected)) {
				enqueueInTransaction(to, "test-link", MailLocale.EN, params);
			}
			for (int i = 0; i < 5; i++) {
				enqueueInTransaction(throttled, "test-link", MailLocale.EN, params);
			}
			ApiException refused = null;
			try {
				enqueueInTransaction(throttled, "test-link", MailLocale.EN, params);
			}
			catch (ApiException e) {
				refused = e;
			}
			worker.runDue();
			testClock().advance(Duration.ofMinutes(5));
			worker.runDue();

			// then
			assertNotNull(refused);
			assertEquals(429, refused.status().value());
			List<String> forbidden = List.of(sends, retried, rejected, throttled, "Set your password",
					"to set a password", LINK, TOKEN, "smtp refused");
			List<String> lines = logs.allMessages();
			for (String line : lines) {
				for (String text : forbidden) {
					assertFalse(line.contains(text), "log line leaks " + text + ": " + line);
				}
			}
			for (JobRows.Row row : mailJobs()) {
				if (row.lastError() != null) {
					for (String text : forbidden) {
						assertFalse(row.lastError().contains(text), "last_error leaks " + text);
					}
				}
			}
			List<String> tags = new ArrayList<>();
			for (Meter meter : meters.getMeters()) {
				for (Tag tag : meter.getId().getTags()) {
					tags.add(tag.getValue());
				}
			}
			for (String tag : tags) {
				for (String text : forbidden) {
					assertFalse(tag.contains(text), "metric tag leaks " + text + ": " + tag);
				}
			}
			List<String> mailLines = logs.allMessages("MailSendHandler");
			for (String to : List.of(sends, retried, rejected)) {
				JobRows.Row job = jobsFor(to).get(0);
				assertTrue(
						mailLines.stream().anyMatch(
								line -> line.contains(job.id().toString()) && line.contains("test-link")),
						"no mail log line with the job id and the template name for " + job.status());
			}
		}
	}
}
