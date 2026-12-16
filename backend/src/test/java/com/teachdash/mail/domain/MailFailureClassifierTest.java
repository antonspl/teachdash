package com.teachdash.mail.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Function;

import org.eclipse.angus.mail.smtp.SMTPSendFailedException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mail.MailParseException;
import org.springframework.mail.MailSendException;

import jakarta.mail.Address;
import jakarta.mail.AuthenticationFailedException;
import jakarta.mail.MessagingException;
import jakarta.mail.SendFailedException;
import jakarta.mail.internet.InternetAddress;

/** mail R2-S5, the constructed exceptions; the closed port is in SmtpMailSenderTest. */
class MailFailureClassifierTest {

	@Test
	@DisplayName("[mail/R2-S5] SMTP failures are classified as temporary or permanent")
	void classifiesTemporaryAndPermanent() throws Exception {
		// given
		Map<String, Exception> temporary = new LinkedHashMap<>();
		temporary.put("421", smtp(421));
		temporary.put("450", smtp(450));
		temporary.put("connect failure", new MessagingException("Could not connect", new ConnectException("refused")));
		temporary.put("timeout", new MessagingException("Read timed out", new SocketTimeoutException("timed out")));
		temporary.put("421 in the failed messages", new MailSendException(failed(smtp(421))));
		temporary.put("connect failure in the failed messages",
				new MailSendException(
						failed(new MessagingException("Could not connect", new ConnectException("refused")))));
		temporary.put("421 in the next exception", chained(new MessagingException("outer"), smtp(421)));
		Map<String, Exception> permanent = new LinkedHashMap<>();
		permanent.put("550", smtp(550));
		permanent.put("553", smtp(553));
		permanent.put("invalid recipient", new SendFailedException("Invalid Addresses", null, new Address[0],
				new Address[0], new Address[] { new InternetAddress("nobody@example.com") }));
		permanent.put("authentication", new AuthenticationFailedException("535 authentication failed"));
		permanent.put("malformed message", new MailParseException("malformed message"));
		permanent.put("550 in the failed messages", new MailSendException(failed(smtp(550))));
		permanent.put("authentication in the failed messages",
				new MailSendException(failed(new AuthenticationFailedException("535 authentication failed"))));
		permanent.put("550 in the next exception", chained(new MessagingException("outer"), smtp(550)));
		Map<String, Function<Exception, Throwable>> wrappers = new LinkedHashMap<>();
		wrappers.put("not wrapped", failure -> failure);
		wrappers.put("MailSendException", failure -> new MailSendException("wrapped", failure));
		wrappers.put("RuntimeException", failure -> new IllegalStateException(failure));
		wrappers.put("MessagingException", failure -> new MessagingException("outer", failure));

		// when and then
		for (var wrapper : wrappers.entrySet()) {
			for (var failure : temporary.entrySet()) {
				assertEquals(false, MailFailureClassifier.isPermanent(wrapper.getValue().apply(failure.getValue())),
						failure.getKey() + " " + wrapper.getKey() + " is temporary");
			}
			for (var failure : permanent.entrySet()) {
				assertEquals(true, MailFailureClassifier.isPermanent(wrapper.getValue().apply(failure.getValue())),
						failure.getKey() + " " + wrapper.getKey() + " is permanent");
			}
		}
	}

	private static Map<Object, Exception> failed(Exception failure) {
		Map<Object, Exception> failedMessages = new LinkedHashMap<>();
		failedMessages.put("message", failure);
		return failedMessages;
	}

	private static MessagingException chained(MessagingException outer, Exception next) {
		outer.setNextException(next);
		return outer;
	}

	private static SMTPSendFailedException smtp(int returnCode) {
		return new SMTPSendFailedException("RCPT TO", returnCode, returnCode + " reply", null, null, null, null);
	}
}
