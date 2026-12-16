package com.teachdash.mail.domain;

public final class MailFailureClassifier {

	private MailFailureClassifier() {
	}

	// STUB: pass 2 walks the cause chain and decides by SMTP return code and exception type
	public static boolean isPermanent(Throwable failure) {
		return false;
	}
}
