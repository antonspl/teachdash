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

	private final MediaService media;

	MediaLookup(MediaFileRepository files, MediaService media) {
		this.files = files;
		this.media = media;
	}

	/** An image of the teacher whose row and stored bytes both exist. */
	public Optional<MediaFile> findImage(UUID teacherId, UUID id) {
		return files.findByIdAndTeacher(id, teacherId)
				.filter(file -> IMAGE.equals(file.kind()))
				.filter(media::hasBytes);
	}
}
