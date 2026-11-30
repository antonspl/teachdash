package com.teachdash.media.api.dto;

import java.util.List;

public record KindLimitResponse(
		long maxBytes,
		List<String> types) {
}
