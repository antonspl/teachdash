package com.teachdash.media.domain;

import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.teachdash.media.persistence.MediaFileRepository;

/** The part of the media package that other packages may use. */
@Service
public class MediaLookup {

	private final MediaFileRepository files;

	private final MediaService media;

	MediaLookup(MediaFileRepository files, MediaService media) {
		this.files = files;
		this.media = media;
	}

	/** A file of the teacher, of the given kind, whose row and stored bytes both exist. */
	public Optional<MediaFile> find(UUID teacherId, UUID id, String kind) {
		Objects.requireNonNull(kind);
		return files.findByIdAndTeacher(id, teacherId)
				.filter(file -> kind.equals(file.kind()))
				.filter(media::hasBytes);
	}
}
