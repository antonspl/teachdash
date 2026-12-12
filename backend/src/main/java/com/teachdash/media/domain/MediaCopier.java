package com.teachdash.media.domain;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.NoSuchFileException;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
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
		return findSourceFiles(lessonId, ownerId, payloadMediaIds).orElseThrow(ApiException::notFound);
	}

	/** As {@link #sourceFiles}, for all lessons of the course: the files are distinct across lessons. */
	@Transactional(propagation = Propagation.MANDATORY, readOnly = true)
	public List<MediaFile> sourceFilesOfCourse(UUID courseId, UUID ownerId, Set<UUID> payloadMediaIds) {
		return findSourceFilesOfCourse(courseId, ownerId, payloadMediaIds).orElseThrow(ApiException::notFound);
	}

	/**
	 * As {@link #sourceFiles}, but empty instead of refusing. Not transactional on purpose: it never throws, so the
	 * pre-copy can use it without marking the caller's transaction rollback-only.
	 */
	public Optional<List<MediaFile>> findSourceFiles(UUID lessonId, UUID ownerId, Set<UUID> payloadMediaIds) {
		return libraryOrEmpty(
				files.findLibraryFilesOfLesson(lessonId, ownerId),
				files.linkedMediaIdsOfLesson(lessonId, ownerId),
				payloadMediaIds);
	}

	/** As {@link #findSourceFiles}, for all lessons of the course. */
	public Optional<List<MediaFile>> findSourceFilesOfCourse(UUID courseId, UUID ownerId, Set<UUID> payloadMediaIds) {
		return libraryOrEmpty(
				files.findLibraryFilesOfCourse(courseId, ownerId),
				files.linkedMediaIdsOfCourse(courseId, ownerId),
				payloadMediaIds);
	}

	private static Optional<List<MediaFile>> libraryOrEmpty(
			List<MediaFile> library, List<UUID> linked, Set<UUID> payloadMediaIds) {
		Set<UUID> allowed = new HashSet<>();
		for (MediaFile file : library) {
			allowed.add(file.id());
		}
		if (!allowed.containsAll(linked) || !allowed.containsAll(payloadMediaIds)) {
			return Optional.empty();
		}
		return Optional.of(library);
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

	/** Whether the bytes of every source file exist; logs nothing, for the pre-copy that the checks under the locks repeat. */
	public boolean allBytesExist(List<MediaFile> sources) {
		return sources.stream().allMatch(source -> storage.exists(source.storageKey()));
	}

	/** A stored copy made before any row lock; reused by {@link #copy} when the source file is unchanged. */
	private record PreCopy(
			MediaFile source,
			String key,
			FileStorage.Stored stored) {

		boolean matches(MediaFile file) {
			return source.id().equals(file.id())
					&& source.storageKey().equals(file.storageKey())
					&& source.sizeBytes() == file.sizeBytes();
		}
	}

	/** The stored copies made by {@link #preCopy}; every key still in it is deleted if the transaction rolls back. */
	public static final class PreCopied {

		private final List<PreCopy> files = new ArrayList<>();

		private final Map<UUID, RuntimeException> storageFailures = new HashMap<>();

		public static PreCopied none() {
			return new PreCopied();
		}

		private PreCopy take(MediaFile source) {
			for (PreCopy preCopy : files) {
				if (preCopy.matches(source)) {
					return preCopy;
				}
			}
			return null;
		}
	}

	/**
	 * Copies the bytes of the source files to new storage keys without any row, so that no row lock is needed while
	 * they stream. A file that cannot be copied is skipped and left to {@link #copy}, which refuses it as before
	 * (only a write failure of the storage is replayed there); a failure here never decides the response. The new keys are deleted if the transaction rolls back.
	 */
	@Transactional(propagation = Propagation.MANDATORY)
	public PreCopied preCopy(List<MediaFile> sources) {
		PreCopied preCopied = new PreCopied();
		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
			@Override
			public void afterCompletion(int status) {
				if (status == STATUS_ROLLED_BACK) {
					preCopied.files.forEach(preCopy -> deleteQuietly(preCopy.key(), preCopy.source().id()));
				}
			}
		});
		for (MediaFile source : sources) {
			preCopyOne(source, preCopied);
		}
		return preCopied;
	}

	private void preCopyOne(MediaFile source, PreCopied preCopied) {
		String key = MediaService.storageKey(UUID.randomUUID());
		try {
			FileStorage.Stored stored = stream(source, key, false);
			preCopied.files.add(new PreCopy(source, key, stored));
		}
		catch (ApiException e) {
			// The checks under the locks log the reason and refuse.
			deleteQuietly(key, source.id());
		}
		catch (SourceReadException e) {
			// Not pre-copied: copy() streams the file again under the locks, where a read error still fails the copy.
			log.warn("The pre-copy of media file {} could not read the source: {}", source.id(),
					e.getClass().getSimpleName());
			deleteQuietly(key, source.id());
		}
		catch (RuntimeException e) {
			// A write failure; replayed by copy() when it reaches this file, after the checks under the locks.
			log.warn("The pre-copy of media file {} failed: {}", source.id(), e.getClass().getSimpleName());
			preCopied.storageFailures.put(source.id(), e);
			deleteQuietly(key, source.id());
		}
	}

	/**
	 * Creates a row and a stored copy of every source file for the target teacher and returns the map from the source
	 * id to the new id. A source file that was pre-copied unchanged only gets its row; the other files are streamed
	 * here, and pre-copied files that are no longer needed are deleted. Must run in the transaction that writes the
	 * rest of the copy: when it rolls back, every new key is deleted. The caller has checked the quota under the
	 * target teacher's row lock.
	 */
	@Transactional(propagation = Propagation.MANDATORY)
	public Map<UUID, UUID> copy(List<MediaFile> sources, UUID targetTeacherId, PreCopied preCopied) {
		List<Written> newKeys = new ArrayList<>();
		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
			@Override
			public void afterCompletion(int status) {
				if (status == STATUS_ROLLED_BACK) {
					newKeys.forEach(written -> deleteQuietly(written.key(), written.sourceId()));
				}
			}
		});
		Map<UUID, UUID> copies = new LinkedHashMap<>();
		for (MediaFile source : sources) {
			UUID id = UUID.randomUUID();
			PreCopy reused = preCopied.take(source);
			String key;
			FileStorage.Stored stored;
			if (reused != null) {
				preCopied.files.remove(reused);
				newKeys.add(new Written(source.id(), id, reused.key()));
				key = reused.key();
				stored = reused.stored();
			}
			else {
				RuntimeException failure = preCopied.storageFailures.get(source.id());
				if (failure != null) {
					throw failure;
				}
				key = MediaService.storageKey(UUID.randomUUID());
				// Registered before the write: a write that fails half-way is removed too.
				newKeys.add(new Written(source.id(), id, key));
				stored = stream(source, key, true);
			}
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
		deleteUnused(preCopied);
		log.info("Copied {} media files, {} bytes", copies.size(), totalBytes(sources));
		return copies;
	}

	private void deleteUnused(PreCopied preCopied) {
		for (PreCopy unused : preCopied.files) {
			deleteQuietly(unused.key(), unused.source().id());
		}
		preCopied.files.clear();
	}

	private FileStorage.Stored stream(MediaFile source, String key, boolean warn) {
		InputStream in;
		try {
			// One byte more than the row says, so that stored bytes longer than the row show up as a size mismatch.
			in = storage.open(source.storageKey(), 0, source.sizeBytes() + 1);
		}
		catch (NoSuchFileException e) {
			if (warn) {
				log.warn("The bytes of media file {} are missing from the storage", source.id());
			}
			throw ApiException.notFound();
		}
		catch (IOException e) {
			throw new SourceReadException(e);
		}
		ReadTracking tracked = new ReadTracking(in);
		try (tracked) {
			FileStorage.Stored stored = storage.put(key, tracked);
			if (stored.sizeBytes() != source.sizeBytes()) {
				if (warn) {
					log.warn("The copy of media file {} has {} bytes, expected {}", source.id(), stored.sizeBytes(),
							source.sizeBytes());
				}
				// Treated like missing bytes (D9); the partly written key is already in newKeys and is deleted on rollback.
				throw ApiException.notFound();
			}
			return stored;
		}
		catch (IOException e) {
			if (tracked.failure != null) {
				throw new SourceReadException(e);
			}
			throw new UncheckedIOException(e);
		}
		catch (RuntimeException e) {
			// A storage may wrap the read error of the source in an unchecked exception.
			if (tracked.failure != null) {
				throw new SourceReadException(tracked.failure);
			}
			throw e;
		}
	}

	/** A failure to open or read the source bytes, as opposed to a failure to write the copy. */
	private static final class SourceReadException extends UncheckedIOException {

		SourceReadException(IOException cause) {
			super(cause);
		}
	}

	/** Remembers a read error of the source, so that it can be told from a write error of the storage. */
	private static final class ReadTracking extends FilterInputStream {

		private IOException failure;

		ReadTracking(InputStream in) {
			super(in);
		}

		@Override
		public int read() throws IOException {
			try {
				return super.read();
			}
			catch (IOException e) {
				failure = e;
				throw e;
			}
		}

		@Override
		public int read(byte[] b, int off, int len) throws IOException {
			try {
				return super.read(b, off, len);
			}
			catch (IOException e) {
				failure = e;
				throw e;
			}
		}
	}

	/** A new storage key and the ids of the file it is a copy of; the key itself is never logged. */
	private record Written(
			UUID sourceId,
			UUID newId,
			String key) {
	}

	private void deleteQuietly(String key, UUID sourceId) {
		try {
			storage.delete(key);
		}
		catch (IOException | RuntimeException e) {
			log.warn("Could not delete the bytes of a new copy of media file {}: {}", sourceId,
					e.getClass().getSimpleName());
		}
	}
}
