package com.teachdash.media.support;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.stream.Stream;

import com.teachdash.media.domain.FileStorage;

/** Wraps a FileStorage whose list() throws, so a cleanup run fails with an exception. */
public class ListFailingFileStorage implements FileStorage {

	private final FileStorage delegate;
	private final boolean failWhileReading;

	public ListFailingFileStorage(FileStorage delegate) {
		this(delegate, false);
	}

	/** With failWhileReading, list() returns a stream that fails when read, like a read that breaks partway through a directory. */
	public ListFailingFileStorage(FileStorage delegate, boolean failWhileReading) {
		this.delegate = delegate;
		this.failWhileReading = failWhileReading;
	}

	@Override
	public Stored put(String key, InputStream content) throws IOException {
		return delegate.put(key, content);
	}

	@Override
	public InputStream open(String key, long offset, long length) throws IOException {
		return delegate.open(key, offset, length);
	}

	@Override
	public void delete(String key) throws IOException {
		delegate.delete(key);
	}

	@Override
	public boolean exists(String key) {
		return delegate.exists(key);
	}

	@Override
	public Stream<StoredObject> list() throws IOException {
		if (failWhileReading) {
			return Stream.generate(() -> {
				throw new UncheckedIOException(new IOException("Simulated list failure"));
			});
		}
		throw new IOException("Simulated list failure");
	}
}
