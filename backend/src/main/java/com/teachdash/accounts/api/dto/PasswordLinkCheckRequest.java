package com.teachdash.accounts.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PasswordLinkCheckRequest(
		@NotBlank @Size(max = 64) String token) {

	@Override
	public String toString() {
		return "PasswordLinkCheckRequest[token=***]";
	}
}
