package com.teachdash.mail.domain;

import com.teachdash.jobs.domain.PermanentJobFailure;

/** The job ends at once because the mail server refused the message for good; last_error holds the code MAIL_REJECTED. */
public class MailRejectedException extends PermanentJobFailure {

	public MailRejectedException() {
		super("The mail server rejected the message", "MAIL_REJECTED");
	}
}
