package com.teachdash.sharelinks.support;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Stream;

import com.teachdash.media.domain.FileStorage;

/**
 * A FileStorage that records the keys of every put and delete and, when told to, fails the n-th put before anything
 * of it is written. Swap it in with SwitchableFileStorage.use(...); the earlier puts and the deletes go to the delegate.
 */
public class RecordingFailingStorage implements FileStorage {

	private final FileStorage delegate;

	private final int failOnPut;

	private final AtomicInteger failFirstOpens = new AtomicInteger();

	private final AtomicInteger putCount = new AtomicInteger();

	private final List<String> puts = new CopyOnWriteArrayList<>();

	private final List<String> deletes = new CopyOnWriteArrayList<>();

	/** Records only. */
	public static RecordingFailingStorage recording(FileStorage delegate) {
		return new RecordingFailingStorage(delegate, 0);
	}

	/** Records, and the put with the given 1-based number throws an IOException. */
	public static RecordingFailingStorage failingOnPut(FileStorage delegate, int number) {
		return new RecordingFailingStorage(delegate, number);
	}

	/** Records, and the first open throws an IOException once (a read error of the source); the puts work. */
	public static RecordingFailingStorage failingFirstOpen(FileStorage delegate) {
		RecordingFailingStorage storage = new RecordingFailingStorage(delegate, 0);
		storage.failFirstOpens.set(1);
		return storage;
	}

	private RecordingFailingStorage(FileStorage delegate, int failOnPut) {
		this.delegate = delegate;
		this.failOnPut = failOnPut;
	}

	public List<String> puts() {
		return List.copyOf(puts);
	}

	public List<String> deletes() {
		return List.copyOf(deletes);
	}

	@Override
	public Stored put(String key, InputStream content) throws IOException {
		puts.add(key);
		if (putCount.incrementAndGet() == failOnPut) {
			content.close();
			throw new IOException("Simulated failure of the storage write");
		}
		return delegate.put(key, content);
	}

	@Override
	public InputStream open(String key, long offset, long length) throws IOException {
		if (failFirstOpens.getAndUpdate(n -> Math.max(0, n - 1)) > 0) {
			throw new IOException("Simulated failure of the storage read");
		}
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
