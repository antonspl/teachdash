package com.teachdash.media.domain;

import java.io.IOException;
import java.io.InputStream;
import java.time.Instant;
import java.util.stream.Stream;

/** Where media bytes live; a disk implementation now, an S3-compatible one later. */
public interface FileStorage {

	/** Size and sha256 (lower-case hex) of the stored bytes, computed while streaming. */
	record Stored(
			long sizeBytes,
			String sha256) {
	}

	/** Reads {@code content} to its end and closes it. */
	Stored put(String key, InputStream content) throws IOException;

	/** An input stream over {@code length} bytes starting at {@code offset}. */
	InputStream open(String key, long offset, long length) throws IOException;

	void delete(String key) throws IOException;

	boolean exists(String key);

	/** A stored object: its key relative to the root with forward slashes, its size and its last-modified time. */
	record StoredObject(
			String key,
			long sizeBytes,
			Instant lastModified) {
	}

	/** Every stored object, temporary files included; the caller closes the stream. */
	Stream<StoredObject> list() throws IOException;
}
