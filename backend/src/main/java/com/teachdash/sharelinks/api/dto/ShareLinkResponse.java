package com.teachdash.sharelinks.api.dto;

import java.time.Instant;

public record ShareLinkResponse(
		boolean active,
		Instant createdAt,
		String link) {

	@Override
	public String toString() {
		return "ShareLinkResponse[active=" + active + "]";
	}
}
