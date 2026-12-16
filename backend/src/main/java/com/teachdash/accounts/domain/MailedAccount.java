package com.teachdash.accounts.domain;

import java.util.UUID;

public record MailedAccount(
		UUID id,
		String mailedTo) {

	@Override
	public String toString() {
		return "MailedAccount[id=" + id + "]";
	}
}
