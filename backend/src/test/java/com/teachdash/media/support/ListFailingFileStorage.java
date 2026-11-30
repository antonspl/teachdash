package com.teachdash.media.support;

import java.io.IOException;
import java.io.InputStream;
import java.util.stream.Stream;

import com.teachdash.media.domain.FileStorage;

/** Wraps a FileStorage whose list() throws, so a cleanup run fails with an exception. */
public class ListFailingFileStorage implements FileStorage {

	private final FileStorage delegate;

	public ListFailingFileStorage(FileStorage delegate) {
		this.delegate = delegate;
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
		throw new IOException("Simulated list failure");
	}
}
