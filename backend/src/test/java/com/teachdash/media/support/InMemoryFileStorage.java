package com.teachdash.media.support;

import java.io.IOException;
import java.io.InputStream;
import java.io.ByteArrayInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Stream;

import com.teachdash.media.domain.FileStorage;

/** A FileStorage that holds its objects in memory and never touches the disk. */
public class InMemoryFileStorage implements FileStorage {

	private record Entry(
			byte[] content,
			Instant lastModified) {
	}

	private final Map<String, Entry> objects = new ConcurrentHashMap<>();

	/** Adds an object of the given size with the given last-modified time. */
	public void add(String key, int sizeBytes, Instant lastModified) {
		objects.put(key, new Entry(new byte[sizeBytes], lastModified));
	}

	public Set<String> keys() {
		return Set.copyOf(objects.keySet());
	}

	@Override
	public Stored put(String key, InputStream content) throws IOException {
		byte[] bytes = content.readAllBytes();
		objects.put(key, new Entry(bytes, Instant.now()));
		try {
			return new Stored(bytes.length,
					HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)));
		}
		catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}

	@Override
	public InputStream open(String key, long offset, long length) throws IOException {
		Entry entry = objects.get(key);
		if (entry == null) {
			throw new java.nio.file.NoSuchFileException(key);
		}
		return new ByteArrayInputStream(entry.content(), (int) offset, (int) length);
	}

	@Override
	public void delete(String key) {
		objects.remove(key);
	}

	@Override
	public boolean exists(String key) {
		return objects.containsKey(key);
	}

	@Override
	public Stream<StoredObject> list() {
		return objects.entrySet().stream()
				.map(entry -> new StoredObject(entry.getKey(), entry.getValue().content().length,
						entry.getValue().lastModified()));
	}
}
