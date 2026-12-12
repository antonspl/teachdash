package com.teachdash.accounts.api.dto;

public record SetPasswordLinkResponse(
		String setPasswordLink) {

	@Override
	public String toString() {
		return "SetPasswordLinkResponse[]";
	}
}
