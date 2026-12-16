package com.teachdash.mail.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.net.ServerSocket;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.RegisterExtension;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import com.icegreen.greenmail.junit5.GreenMailExtension;
import com.icegreen.greenmail.util.ServerSetup;
import com.teachdash.jobs.support.JobRows;
import com.teachdash.mail.support.FakeJobContext;
import com.teachdash.mail.support.MailTest;

import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** mail R1-S1 and the closed-port part of R2-S5: the real adapter against a real SMTP server. */
class SmtpMailSenderTest extends MailTest {

	@RegisterExtension
	static final GreenMailExtension GREEN_MAIL = new GreenMailExtension(new ServerSetup(0, "127.0.0.1", "smtp"))
			.withPerMethodLifecycle(false);

	@DynamicPropertySource
	static void smtpServer(DynamicPropertyRegistry registry) {
		registry.add("spring.mail.port", () -> GREEN_MAIL.getSmtp().getPort());
	}

	@Autowired
	private SmtpMailSender smtpSender;

	@Autowired
	private MailProperties properties;

	@BeforeEach
	void emptyMailboxes() throws Exception {
		GREEN_MAIL.purgeEmailFromAllMailboxes();
	}

	@Test
	@DisplayName("[mail/R1-S1] A successful send hands one message with the right sender, recipient, subject and body to the server")
	void successfulSendReachesTheServer() throws Exception {
		// given
		String to = "anna@example.com";
		MailSendHandler handler = new MailSendHandler(smtpSender, properties);
		enqueueInTransaction(to, "test-hello", MailLocale.EN, Map.of("name", "Anna"));
		List<JobRows.Row> jobs = jobsFor(to);
		JsonNode payload = jobs.isEmpty() ? JsonMapper.builder().build().createObjectNode() : jobs.get(0).payload();

		// when
		handler.handle(new FakeJobContext(payload));

		// then
		assertEquals(1, jobs.size());
		MimeMessage[] received = GREEN_MAIL.getReceivedMessages();
		assertEquals(1, received.length);
		MimeMessage message = received[0];
		assertEquals(1, message.getFrom().length);
		assertEquals("noreply@teachdash.test", ((InternetAddress) message.getFrom()[0]).getAddress());
		assertEquals(1, message.getAllRecipients().length);
		assertEquals(to, ((InternetAddress) message.getAllRecipients()[0]).getAddress());
		assertEquals("Hello from teachdash", message.getSubject());
		assertTrue(message.getContentType().startsWith("text/plain"), message.getContentType());
		String body = ((String) message.getContent()).replace("\r\n", "\n");
		assertTrue(body.contains("Hi Anna, welcome."), body);
		assertFalse(body.contains("{name}"), body);
	}

	@Test
	@DisplayName("[mail/R1-S1] A Russian message reaches the server with the subject and body intact")
	void russianMessageReachesTheServerIntact() throws Exception {
		// given
		String to = "anna@example.com";
		MailSendHandler handler = new MailSendHandler(smtpSender, properties);
		enqueueInTransaction(to, "test-hello", MailLocale.RU, Map.of("name", "Анна"));
		List<JobRows.Row> jobs = jobsFor(to);
		JsonNode payload = jobs.isEmpty() ? JsonMapper.builder().build().createObjectNode() : jobs.get(0).payload();

		// when
		handler.handle(new FakeJobContext(payload));

		// then
		assertEquals(1, jobs.size());
		MimeMessage[] received = GREEN_MAIL.getReceivedMessages();
		assertEquals(1, received.length);
		assertEquals("Привет от teachdash", received[0].getSubject());
		String body = ((String) received[0].getContent()).replace("\r\n", "\n");
		assertTrue(body.contains("Здравствуйте, Анна, добро пожаловать."), body);
	}

	@Test
	@DisplayName("[mail/R2-S5] A send to a closed port fails with a temporary error")
	void closedPortIsTemporary() throws IOException {
		// given
		int closedPort;
		try (ServerSocket socket = new ServerSocket(0)) {
			closedPort = socket.getLocalPort();
		}
		JavaMailSenderImpl javaMailSender = new JavaMailSenderImpl();
		javaMailSender.setHost("127.0.0.1");
		javaMailSender.setPort(closedPort);
		javaMailSender.getJavaMailProperties().setProperty("mail.smtp.connectiontimeout", "2000");
		javaMailSender.getJavaMailProperties().setProperty("mail.smtp.timeout", "2000");
		SmtpMailSender adapter = new SmtpMailSender(javaMailSender);
		MailMessage message = new MailMessage("noreply@teachdash.test", "anna@example.com", "Subject", "Body");

		// when
		MailException failure = assertThrows(MailException.class, () -> adapter.send(message));

		// then
		assertFalse(MailFailureClassifier.isPermanent(failure));
	}
}
