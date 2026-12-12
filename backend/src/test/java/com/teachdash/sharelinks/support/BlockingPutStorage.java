package com.teachdash.sharelinks.support;

import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Stream;

import com.teachdash.media.domain.FileStorage;

/** A FileStorage whose first put waits until released, so a test can act while a copy is streaming bytes; every put is counted. */
public class BlockingPutStorage implements FileStorage {

	private final FileStorage delegate;

	private final CountDownLatch entered = new CountDownLatch(1);

	private final CountDownLatch released = new CountDownLatch(1);

	private final AtomicInteger puts = new AtomicInteger();

	public BlockingPutStorage(FileStorage delegate) {
		this.delegate = delegate;
	}

	/** Waits until a put is in progress; false on timeout. */
	public boolean awaitEntered(long seconds) throws InterruptedException {
		return entered.await(seconds, TimeUnit.SECONDS);
	}

	/** How many puts were started, blocked or not. */
	public int putCount() {
		return puts.get();
	}

	public void release() {
		released.countDown();
	}

	@Override
	public Stored put(String key, InputStream content) throws IOException {
		if (puts.incrementAndGet() == 1) {
			entered.countDown();
			try {
				released.await(30, TimeUnit.SECONDS);
			}
			catch (InterruptedException e) {
				Thread.currentThread().interrupt();
			}
		}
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
		return delegate.list();
	}
}
