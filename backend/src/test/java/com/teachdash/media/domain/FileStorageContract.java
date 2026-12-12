package com.teachdash.media.domain;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.Iterator;
import java.util.List;
import java.util.Optional;
import java.util.Random;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** The contract every FileStorage implementation must keep; a later S3 test extends it. */
abstract class FileStorageContract {

	private static final String KEY = "ab/cd/0123456789abcdef";

	protected abstract FileStorage storage();

	/** The number of files the implementation holds in any form, including temp files. */
	protected abstract long fileCount();

	@Test
	@DisplayName("[media-files/R1-S9] The FileStorage contract holds")
	void contractHolds() throws Exception {
		// given a storage and some bytes
		byte[] bytes = new byte[300];
		new Random(1).nextBytes(bytes);
		byte[] sha = MessageDigest.getInstance("SHA-256").digest(bytes);

		// when a stream is put, opened whole, opened by range, checked, deleted and checked again
		FileStorage.Stored stored = storage().put(KEY, new ByteArrayInputStream(bytes));
		byte[] whole = storage().open(KEY, 0, bytes.length).readAllBytes();
		byte[] range = storage().open(KEY, 100, 50).readAllBytes();
		boolean existsAfterPut = storage().exists(KEY);
		storage().delete(KEY);
		boolean existsAfterDelete = storage().exists(KEY);

		// then size and sha256 come from streaming, the opened bytes are the put bytes, and exists goes true then false
		assertEquals(300, stored.sizeBytes());
		assertEquals(HexFormat.of().formatHex(sha), stored.sha256());
		assertArrayEquals(bytes, whole);
		assertArrayEquals(java.util.Arrays.copyOfRange(bytes, 100, 150), range);
		assertTrue(existsAfterPut);
		assertFalse(existsAfterDelete);

		// when a put is made with a stream that throws after some bytes
		assertThrows(IOException.class, () -> storage().put(KEY, new ThrowingAfter(bytes, 100)));

		// then the failed put left no file under the key and no temp file
		assertFalse(storage().exists(KEY));
		assertEquals(0, fileCount());
	}

	/** A leftover temporary file of a crashed put, created behind the storage's back; empty when the implementation has none. */
	protected Optional<String> createLeftoverTemp() throws IOException {
		return Optional.empty();
	}

	@Test
	@DisplayName("[media-cleanup/R2-S7] FileStorage.list returns key, size and last-modified time, and tolerates a file that vanishes")
	void listReturnsKeysSizesAndTimesAndToleratesVanishingFiles() throws Exception {
		// given a storage with files put at three keys of different sizes, one of them deleted afterwards
		String first = "ab/cd/00000000-0000-0000-0000-000000000001";
		String second = "ab/ce/00000000-0000-0000-0000-000000000002";
		String third = "cd/ef/00000000-0000-0000-0000-000000000003";
		Instant before = Instant.now().minusSeconds(5);
		storage().put(first, new ByteArrayInputStream(new byte[10]));
		storage().put(second, new ByteArrayInputStream(new byte[20]));
		storage().put(third, new ByteArrayInputStream(new byte[30]));
		Instant after = Instant.now().plusSeconds(5);
		storage().delete(third);

		// when list() is called and the stream is closed
		List<FileStorage.StoredObject> listed;
		try (Stream<FileStorage.StoredObject> stream = storage().list()) {
			listed = stream.toList();
		}

		// then exactly the two remaining keys come back with their sizes and a last-modified time of the put
		assertEquals(Set.of(first, second),
				listed.stream().map(FileStorage.StoredObject::key).collect(Collectors.toSet()));
		assertEquals(2, listed.size());
		for (FileStorage.StoredObject object : listed) {
			assertEquals(object.key().equals(first) ? 10 : 20, object.sizeBytes());
			assertFalse(object.lastModified().isBefore(before), object.key());
			assertFalse(object.lastModified().isAfter(after), object.key());
		}

		// when a file is deleted by another thread while the listing is being read
		List<String> seen = new ArrayList<>();
		try (Stream<FileStorage.StoredObject> stream = storage().list()) {
			Iterator<FileStorage.StoredObject> iterator = stream.iterator();
			seen.add(iterator.next().key());
			String other = seen.get(0).equals(first) ? second : first;
			Thread thread = Thread.ofPlatform().start(() -> {
				try {
					storage().delete(other);
				}
				catch (IOException e) {
					throw new IllegalStateException(e);
				}
			});
			thread.join();
			while (iterator.hasNext()) {
				seen.add(iterator.next().key());
			}
		}

		// then the listing did not fail and returned only keys that were put
		assertTrue(Set.of(first, second).containsAll(seen));

		// given an empty storage, when list() is called, then it returns no element
		storage().delete(first);
		storage().delete(second);
		try (Stream<FileStorage.StoredObject> stream = storage().list()) {
			assertEquals(0, stream.count());
		}

		// given a leftover temporary file of a crashed put (where the implementation has them)
		Optional<String> temp = createLeftoverTemp();
		// when list() is called, then the temp file is listed with its key
		try (Stream<FileStorage.StoredObject> stream = storage().list()) {
			assertEquals(temp.map(Set::of).orElse(Set.of()),
					stream.map(FileStorage.StoredObject::key).collect(Collectors.toSet()));
		}
	}

	private static final class ThrowingAfter extends InputStream {

		private final byte[] bytes;
		private final int limit;
		private int position;

		ThrowingAfter(byte[] bytes, int limit) {
			this.bytes = bytes;
			this.limit = limit;
		}

		@Override
		public int read() throws IOException {
			if (position >= limit) {
				throw new IOException("Simulated failure while reading");
			}
			return bytes[position++] & 0xFF;
		}
	}
}
