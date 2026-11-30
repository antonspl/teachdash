package com.teachdash.media.support;

import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;

import com.teachdash.media.domain.FileStorage;

/** Wraps a FileStorage whose list() waits until released, so a test can keep a cleanup run in progress. */
public class BlockingListFileStorage implements FileStorage {

	private final FileStorage delegate;
	private final CountDownLatch entered = new CountDownLatch(1);
	private final CountDownLatch released = new CountDownLatch(1);

	public BlockingListFileStorage(FileStorage delegate) {
		this.delegate = delegate;
	}

	/** Waits until a run is inside list(); false on timeout. */
	public boolean awaitEntered(long seconds) throws InterruptedException {
		return entered.await(seconds, TimeUnit.SECONDS);
	}

	public void release() {
		released.countDown();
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
		entered.countDown();
		try {
			released.await(30, TimeUnit.SECONDS);
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
		}
		return delegate.list();
	}
}
