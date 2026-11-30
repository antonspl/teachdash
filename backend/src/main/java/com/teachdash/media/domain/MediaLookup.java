package com.teachdash.media.domain;

import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;

@Service
public class MediaLookup {

	// STUB: finds nothing; pass 2 looks up the teacher's image file.
	public Optional<MediaFile> findImage(UUID teacherId, UUID id) {
		return Optional.empty();
	}
}
