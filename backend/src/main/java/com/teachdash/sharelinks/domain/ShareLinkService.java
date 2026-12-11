package com.teachdash.sharelinks.domain;

import java.util.Optional;

import org.springframework.stereotype.Service;

@Service
public class ShareLinkService {

	// STUB: finds nothing; pass 2 hashes the token and reads the link of an active owner (content-sharing R3).
	public Optional<ShareTarget> findByToken(String token) {
		return Optional.empty();
	}
}
