package com.teachdash.media.support;

import java.io.IOException;
import java.io.InputStream;
import java.util.stream.Stream;

import com.teachdash.media.domain.DiskFileStorage;
import com.teachdash.media.domain.FileStorage;

/** The FileStorage bean of the cleanup tests: the disk storage until a test swaps in a double, reset before each test. */
public class SwitchableFileStorage implements FileStorage {

	private final DiskFileStorage disk;
	private volatile FileStorage current;

	SwitchableFileStorage(DiskFileStorage disk) {
		this.disk = disk;
		this.current = disk;
	}

	public DiskFileStorage disk() {
		return disk;
	}

	public void use(FileStorage storage) {
		this.current = storage;
	}

	public void reset() {
		this.current = disk;
	}

	@Override
	public Stored put(String key, InputStream content) throws IOException {
		return current.put(key, content);
	}

	@Override
	public InputStream open(String key, long offset, long length) throws IOException {
		return current.open(key, offset, length);
	}

	@Override
	public void delete(String key) throws IOException {
		current.delete(key);
	}

	@Override
	public boolean exists(String key) {
		return current.exists(key);
	}

	@Override
	public Stream<StoredObject> list() throws IOException {
		return current.list();
	}
}
