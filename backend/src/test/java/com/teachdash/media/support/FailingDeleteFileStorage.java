package com.teachdash.media.support;

import java.io.IOException;
import java.io.InputStream;
import java.util.stream.Stream;

import com.teachdash.media.domain.FileStorage;

/** Wraps a FileStorage; the delete of one key fails with an IOException until repaired. */
public class FailingDeleteFileStorage implements FileStorage {

	private final FileStorage delegate;
	private final String failingKey;
	private volatile boolean repaired;

	public FailingDeleteFileStorage(FileStorage delegate, String failingKey) {
		this.delegate = delegate;
		this.failingKey = failingKey;
	}

	public void repair() {
		repaired = true;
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
		if (!repaired && key.equals(failingKey)) {
			throw new IOException("Simulated delete failure");
		}
		delegate.delete(key);
	}

	@Override
	public boolean exists(String key) {
		return delegate.exists(key);
	}

	@Override
	public Stream<StoredObject> list() throws IOException {
		return delegate.list();
	}
}
