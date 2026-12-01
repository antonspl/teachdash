package com.teachdash.media.support;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.stream.Stream;

import com.teachdash.media.domain.FileStorage;

/** Wraps a FileStorage and records the keys of every write (put) and delete. */
public class RecordingFileStorage implements FileStorage {

	private final FileStorage delegate;
	private final List<String> puts = new CopyOnWriteArrayList<>();
	private final List<String> deletes = new CopyOnWriteArrayList<>();

	RecordingFileStorage(FileStorage delegate) {
		this.delegate = delegate;
	}

	public List<String> puts() {
		return List.copyOf(puts);
	}

	public List<String> deletes() {
		return List.copyOf(deletes);
	}

	public void clear() {
		puts.clear();
		deletes.clear();
	}

	@Override
	public Stored put(String key, InputStream content) throws IOException {
		puts.add(key);
		return delegate.put(key, content);
	}

	@Override
	public InputStream open(String key, long offset, long length) throws IOException {
		return delegate.open(key, offset, length);
	}

	@Override
	public void delete(String key) throws IOException {
		deletes.add(key);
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
