package com.teachdash.media.domain;

import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.teachdash.media.persistence.MediaFileRepository;

/** The part of the media package that other packages may use. */
@Service
public class MediaLookup {

	private static final String IMAGE = "image";

	private final MediaFileRepository files;

	MediaLookup(MediaFileRepository files) {
		this.files = files;
	}

	public Optional<MediaFile> findImage(UUID teacherId, UUID id) {
		return files.findByIdAndTeacher(id, teacherId)
				.filter(file -> IMAGE.equals(file.kind()));
	}
}
