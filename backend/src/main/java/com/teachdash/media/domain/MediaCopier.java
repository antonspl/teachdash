package com.teachdash.media.domain;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.NoSuchFileException;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.teachdash.common.ApiException;
import com.teachdash.media.persistence.MediaFileRepository;

/** Copies the library files of a lesson into new files of another teacher: new rows, new storage keys, streamed bytes. */
@Service
public class MediaCopier {

	private static final Logger log = LoggerFactory.getLogger(MediaCopier.class);

	private final MediaFileRepository files;
	private final FileStorage storage;
	private final Clock clock;

	MediaCopier(MediaFileRepository files, FileStorage storage, Clock clock) {
		this.files = files;
		this.storage = storage;
		this.clock = clock;
	}

	/**
	 * The distinct library files of the owner that the lesson uses. Any media the lesson's items link that is not one
	 * of them (another teacher's file, an answer file, an unknown id), or any id in {@code payloadMediaIds} that is
	 * not one of them, refuses the copy with the 404 of the media read. Writes nothing.
	 */
	@Transactional(propagation = Propagation.MANDATORY, readOnly = true)
	public List<MediaFile> sourceFiles(UUID lessonId, UUID ownerId, Set<UUID> payloadMediaIds) {
		return requireLibrary(
				files.findLibraryFilesOfLesson(lessonId, ownerId),
				files.linkedMediaIdsOfLesson(lessonId, ownerId),
				payloadMediaIds);
	}

	/** As {@link #sourceFiles}, for all lessons of the course: the files are distinct across lessons. */
	@Transactional(propagation = Propagation.MANDATORY, readOnly = true)
	public List<MediaFile> sourceFilesOfCourse(UUID courseId, UUID ownerId, Set<UUID> payloadMediaIds) {
		return requireLibrary(
				files.findLibraryFilesOfCourse(courseId, ownerId),
				files.linkedMediaIdsOfCourse(courseId, ownerId),
				payloadMediaIds);
	}

	private static List<MediaFile> requireLibrary(List<MediaFile> library, List<UUID> linked, Set<UUID> payloadMediaIds) {
		Set<UUID> allowed = new HashSet<>();
		for (MediaFile file : library) {
			allowed.add(file.id());
		}
		if (!allowed.containsAll(linked) || !allowed.containsAll(payloadMediaIds)) {
			throw ApiException.notFound();
		}
		return library;
	}

	/** The total size of the files, for the quota check. */
	public static long totalBytes(List<MediaFile> sources) {
		long total = 0;
		for (MediaFile source : sources) {
			total += source.sizeBytes();
		}
		return total;
	}

	/** The 404 of the media read when the bytes of any source file are missing; writes nothing. */
	public void requireBytes(List<MediaFile> sources) {
		for (MediaFile source : sources) {
			if (!storage.exists(source.storageKey())) {
				log.warn("The bytes of media file {} are missing from the storage", source.id());
				throw ApiException.notFound();
			}
		}
	}

	/**
	 * Creates a row and a stored copy of every source file for the target teacher and returns the map from the source
	 * id to the new id. Must run in the transaction that writes the rest of the copy: when it rolls back, every new
	 * key is deleted. The caller has checked the quota under the target teacher's row lock.
	 */
	@Transactional(propagation = Propagation.MANDATORY)
	public Map<UUID, UUID> copy(List<MediaFile> sources, UUID targetTeacherId) {
		List<Written> newKeys = new ArrayList<>();
		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
			@Override
			public void afterCompletion(int status) {
				if (status == STATUS_ROLLED_BACK) {
					newKeys.forEach(MediaCopier.this::deleteQuietly);
				}
			}
		});
		Map<UUID, UUID> copies = new LinkedHashMap<>();
		for (MediaFile source : sources) {
			UUID id = UUID.randomUUID();
			String key = MediaService.storageKey(UUID.randomUUID());
			// Registered before the write: a write that fails half-way is removed too.
			newKeys.add(new Written(source.id(), id, key));
			FileStorage.Stored stored = stream(source, key);
			files.insert(new MediaFile(
					id,
					targetTeacherId,
					null,
					source.kind(),
					source.contentType(),
					stored.sizeBytes(),
					stored.sha256(),
					key,
					clock.instant().truncatedTo(ChronoUnit.MILLIS)));
			copies.put(source.id(), id);
		}
		log.info("Copied {} media files, {} bytes", copies.size(), totalBytes(sources));
		return copies;
	}

	private FileStorage.Stored stream(MediaFile source, String key) {
		InputStream in;
		try {
			// One byte more than the row says, so that stored bytes longer than the row show up as a size mismatch.
			in = storage.open(source.storageKey(), 0, source.sizeBytes() + 1);
		}
		catch (NoSuchFileException e) {
			log.warn("The bytes of media file {} are missing from the storage", source.id());
			throw ApiException.notFound();
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		try (in) {
			FileStorage.Stored stored = storage.put(key, in);
			if (stored.sizeBytes() != source.sizeBytes()) {
				log.warn("The copy of media file {} has {} bytes, expected {}", source.id(), stored.sizeBytes(),
						source.sizeBytes());
				// Treated like missing bytes (D9); the partly written key is already in newKeys and is deleted on rollback.
				throw ApiException.notFound();
			}
			return stored;
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	/** A new storage key and the ids of the file it is a copy of; the key itself is never logged. */
	private record Written(UUID sourceId, UUID newId, String key) {
	}

	private void deleteQuietly(Written written) {
		try {
			storage.delete(written.key());
		}
		catch (IOException | RuntimeException e) {
			log.warn("Could not delete the bytes of the new media file {} (copy of {}) after a failed copy", written.newId(),
					written.sourceId(), e.getClass().getSimpleName());
		}
	}
}
