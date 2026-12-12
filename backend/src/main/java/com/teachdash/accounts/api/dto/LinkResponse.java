package com.teachdash.accounts.api.dto;

public record LinkResponse(
		String link) {

	@Override
	public String toString() {
		return "LinkResponse[]";
	}
}
