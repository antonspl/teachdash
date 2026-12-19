package com.teachdash.enrolment.api.dto;

import java.util.UUID;

public record MailedStudent(
		UUID id,
		String mailedTo) {

	@Override
	public String toString() {
		return "MailedStudent[id=" + id + "]";
	}
}
