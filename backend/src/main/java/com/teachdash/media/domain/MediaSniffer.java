package com.teachdash.media.domain;

import java.util.Optional;

import org.springframework.stereotype.Component;

// STUB: pass 1 only; replaced by the real sniffer in task 3.1.
@Component
public class MediaSniffer {

	public record Match(String contentType, String kind) {
	}

	public Optional<Match> sniff(byte[] head) {
		throw new UnsupportedOperationException("STUB");
	}
}
