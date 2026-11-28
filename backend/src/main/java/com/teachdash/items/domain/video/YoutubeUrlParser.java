package com.teachdash.items.domain.video;

import java.util.Optional;

public final class YoutubeUrlParser {

	public record Match(String videoId, Integer startSeconds) {
	}

	private YoutubeUrlParser() {
	}

	public static Optional<Match> parse(String url) {
		// STUB: matches nothing, replaced in pass 2
		return Optional.empty();
	}
}
