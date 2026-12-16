package com.teachdash.accounts.api.dto;

public record MailedTo(
		String mailedTo) {

	@Override
	public String toString() {
		return "MailedTo[]";
	}
}
