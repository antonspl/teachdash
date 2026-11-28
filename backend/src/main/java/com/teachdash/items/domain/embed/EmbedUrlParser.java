package com.teachdash.items.domain.embed;

import java.util.Optional;

// STUB: parses nothing (tasks 3.1)
public final class EmbedUrlParser {

	public record Match(String provider, String embedId) {
	}

	private EmbedUrlParser() {
	}

	public static Optional<Match> parse(String url) {
		return Optional.empty();
	}
}
