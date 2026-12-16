package com.teachdash.mail.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.jobs.support.JobRows;
import com.teachdash.mail.support.MailTest;

/** mail R1-S3: the SMTP host is set and the sender address is blank. */
@TestPropertySource(properties = { "spring.mail.host=localhost", "teachdash.mail.from=" })
class MailNoSenderTest extends MailTest {

	@Test
	@DisplayName("[mail/R1-S3] A blank sender counts as not configured, even with a host")
	void blankSenderIsNotConfigured() {
		// given
		String to = address("anna");

		// when
		enqueueHello(to);
		worker.runDue();

		// then
		List<JobRows.Row> jobs = jobsFor(to);
		assertEquals(1, jobs.size());
		assertEquals("failed", jobs.get(0).status());
		assertEquals("MailNotConfiguredException", jobs.get(0).lastError());
		assertEquals(0, sender.calls());
		assertEquals(0, sender.sent().size());
	}
}
