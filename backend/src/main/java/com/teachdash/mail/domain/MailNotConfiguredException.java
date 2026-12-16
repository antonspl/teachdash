package com.teachdash.mail.domain;

import com.teachdash.jobs.domain.PermanentJobFailure;

/** The job ends at once because host or sender is not set; last_error holds this class name. */
public class MailNotConfiguredException extends PermanentJobFailure {

	public MailNotConfiguredException() {
		super("Mail is not configured");
	}
}
