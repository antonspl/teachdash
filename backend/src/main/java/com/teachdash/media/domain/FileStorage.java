package com.teachdash.media.domain;

import java.io.IOException;
import java.io.InputStream;

/** Where media bytes live; a disk implementation now, an S3-compatible one later. */
public interface FileStorage {

	/** Size and sha256 (lower-case hex) of the stored bytes, computed while streaming. */
	record Stored(long sizeBytes, String sha256) {
	}

	/** Reads {@code content} to its end and closes it. */
	Stored put(String key, InputStream content) throws IOException;

	/** An input stream over {@code length} bytes starting at {@code offset}. */
	InputStream open(String key, long offset, long length) throws IOException;

	void delete(String key) throws IOException;

	boolean exists(String key);
}
