package com.teachdash.accounts.api.dto;

import com.teachdash.common.validation.EmailAddress;
import com.teachdash.common.validation.Normalize;

public record PasswordResetRequest(
		@EmailAddress String email) {

	public PasswordResetRequest {
		email = Normalize.strip(email);
	}

	@Override
	public String toString() {
		return "PasswordResetRequest[]";
	}
}
