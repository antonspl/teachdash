package com.teachdash.media.domain;

import java.util.Collection;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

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

	/** The ids among the given ones that are files of the teacher, of the given kind, whose row and stored bytes both exist. */
	public Set<UUID> findOwn(UUID teacherId, Collection<UUID> ids, String kind) {
		Objects.requireNonNull(kind);
		if (ids.isEmpty()) {
			return Set.of();
		}
		return files.findOwnOfKind(ids, teacherId, kind).stream()
				.filter(media::hasBytes)
				.map(MediaFile::id)
				.collect(Collectors.toSet());
	}

	/** True when the student owns the answer file and no answer other than their answer to the item links it. */
	public boolean isFreeAnswerFile(UUID studentId, UUID itemId, UUID mediaId) {
		return files.isFreeAnswerFile(studentId, itemId, mediaId);
	}
}
