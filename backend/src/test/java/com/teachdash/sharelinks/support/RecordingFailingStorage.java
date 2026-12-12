package com.teachdash.sharelinks.support;

import java.io.FilterInputStream;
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

	private String failingOpenKey;

	private boolean failingOpenMidStream;

	private long failingOpenAfterBytes;

	private final AtomicInteger failingOpens = new AtomicInteger();

	private final List<String> opens = new CopyOnWriteArrayList<>();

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

	/** Records, and the first open of the key throws an IOException once (a read error of the source); the puts work. */
	public static RecordingFailingStorage failingFirstOpenOf(FileStorage delegate, String key) {
		RecordingFailingStorage storage = new RecordingFailingStorage(delegate, 0);
		storage.failingOpenKey = key;
		storage.failingOpens.set(1);
		return storage;
	}

	/**
	 * Records, and the first open of the key succeeds but its stream throws an IOException once it has returned the
	 * given number of bytes (a read error in the middle of the stream); the puts work.
	 */
	public static RecordingFailingStorage failingFirstReadOf(FileStorage delegate, String key, long afterBytes) {
		RecordingFailingStorage storage = failingFirstOpenOf(delegate, key);
		storage.failingOpenMidStream = true;
		storage.failingOpenAfterBytes = afterBytes;
		return storage;
	}

	private RecordingFailingStorage(FileStorage delegate, int failOnPut) {
		this.delegate = delegate;
		this.failOnPut = failOnPut;
	}

	public List<String> puts() {
		return List.copyOf(puts);
	}

	/** The keys of every open, in order. */
	public List<String> opens() {
		return List.copyOf(opens);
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
		opens.add(key);
		if (key.equals(failingOpenKey) && failingOpens.getAndUpdate(n -> Math.max(0, n - 1)) > 0) {
			if (!failingOpenMidStream) {
				throw new IOException("Simulated failure of the storage read");
			}
			return new FailingAfter(delegate.open(key, offset, length), failingOpenAfterBytes);
		}
		return delegate.open(key, offset, length);
	}

	/** Returns the first bytes and then throws on every read. */
	private static final class FailingAfter extends FilterInputStream {

		private long remaining;

		FailingAfter(InputStream in, long afterBytes) {
			super(in);
			this.remaining = afterBytes;
		}

		@Override
		public int read() throws IOException {
			if (remaining <= 0) {
				throw new IOException("Simulated failure of the storage read");
			}
			int value = super.read();
			if (value >= 0) {
				remaining--;
			}
			return value;
		}

		@Override
		public int read(byte[] b, int off, int len) throws IOException {
			if (remaining <= 0) {
				throw new IOException("Simulated failure of the storage read");
			}
			int read = super.read(b, off, (int) Math.min(len, remaining));
			if (read > 0) {
				remaining -= read;
			}
			return read;
		}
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
