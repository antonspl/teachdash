package com.teachdash.accounts.api.dto;

import java.util.UUID;

public record CreatedTeacherMailed(
		UUID id,
		String mailedTo) {

	@Override
	public String toString() {
		return "CreatedTeacherMailed[id=" + id + "]";
	}
}
