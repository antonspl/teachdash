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
import java.util.HexFormat;
import java.util.Random;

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
