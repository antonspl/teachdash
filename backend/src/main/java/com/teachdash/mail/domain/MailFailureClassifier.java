package com.teachdash.mail.domain;

import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Set;

import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailParseException;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.MailSendException;

import jakarta.mail.AuthenticationFailedException;
import jakarta.mail.MessagingException;
import jakarta.mail.SendFailedException;

/** Decides whether a send failure is permanent (no retry); anything not recognised is temporary. */
public final class MailFailureClassifier {

	private enum Verdict {
		PERMANENT,
		TEMPORARY,
		UNDECIDED
	}

	private MailFailureClassifier() {
	}

	public static boolean isPermanent(Throwable failure) {
		Set<Throwable> seen = Collections.newSetFromMap(new IdentityHashMap<>());
		return decide(failure, seen) == Verdict.PERMANENT;
	}

	private static Verdict decide(Throwable failure, Set<Throwable> seen) {
		if (failure == null || !seen.add(failure)) {
			return Verdict.UNDECIDED;
		}
		Verdict own = own(failure);
		if (own != Verdict.UNDECIDED) {
			return own;
		}
		Verdict next = decide(failure.getCause(), seen);
		if (next != Verdict.UNDECIDED) {
			return next;
		}
		if (failure instanceof MessagingException messaging) {
			next = decide(messaging.getNextException(), seen);
			if (next != Verdict.UNDECIDED) {
				return next;
			}
		}
		if (failure instanceof MailSendException sendException) {
			for (Exception failed : sendException.getFailedMessages().values()) {
				next = decide(failed, seen);
				if (next != Verdict.UNDECIDED) {
					return next;
				}
			}
		}
		return Verdict.UNDECIDED;
	}

	private static Verdict own(Throwable failure) {
		int returnCode = smtpReturnCode(failure);
		if (returnCode > 0) {
			return byReturnCode(returnCode);
		}
		if (failure instanceof SendFailedException send) {
			boolean invalid = send.getInvalidAddresses() != null && send.getInvalidAddresses().length > 0;
			return invalid ? Verdict.PERMANENT : Verdict.UNDECIDED;
		}
		if (failure instanceof AuthenticationFailedException
				|| failure instanceof MailParseException
				|| failure instanceof MailPreparationException
				|| failure instanceof MailAuthenticationException) {
			return Verdict.PERMANENT;
		}
		return Verdict.UNDECIDED;
	}

	// The SMTP exception classes live in the Angus Mail runtime jar, which is not on the compile class path.
	private static int smtpReturnCode(Throwable failure) {
		for (Class<?> type = failure.getClass(); type != null; type = type.getSuperclass()) {
			String name = type.getName();
			if (name.equals("org.eclipse.angus.mail.smtp.SMTPSendFailedException")
					|| name.equals("org.eclipse.angus.mail.smtp.SMTPAddressFailedException")) {
				try {
					return (int) type.getMethod("getReturnCode").invoke(failure);
				}
				catch (ReflectiveOperationException e) {
					return 0;
				}
			}
		}
		return 0;
	}

	private static Verdict byReturnCode(int code) {
		if (code >= 500 && code < 600) {
			return Verdict.PERMANENT;
		}
		if (code >= 400 && code < 500) {
			return Verdict.TEMPORARY;
		}
		return Verdict.UNDECIDED;
	}
}
