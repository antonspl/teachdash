package com.teachdash.media.domain;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The disk implementation on a temp directory. */
class DiskFileStorageTest extends FileStorageContract {

	@TempDir
	Path root;

	@Override
	protected FileStorage storage() {
		return new DiskFileStorage(root.toString());
	}

	@Override
	protected Optional<String> createLeftoverTemp() throws IOException {
		Files.createDirectories(root.resolve("ab/cd"));
		Files.write(root.resolve("ab/cd/upload-123.tmp"), new byte[5]);
		return Optional.of("ab/cd/upload-123.tmp");
	}

	@Override
	protected long fileCount() {
		try (Stream<Path> paths = Files.walk(root)) {
			return paths.filter(Files::isRegularFile).count();
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	@Test
	@DisplayName("[media-cleanup/R2-S7] list ignores directories outside the key layout")
	void listIgnoresForeignDirectories() throws IOException {
		// given a stored file, a foreign directory with a file, and a too deep directory
		String key = "ab/cd/00000000-0000-0000-0000-000000000001";
		storage().put(key, new ByteArrayInputStream(new byte[3]));
		Files.createDirectories(root.resolve("lost+found"));
		Files.write(root.resolve("lost+found/file"), new byte[1]);
		Files.createDirectories(root.resolve("ab/cd/ef"));
		Files.write(root.resolve("ab/cd/ef/file"), new byte[1]);

		// when list() is called
		List<String> keys;
		try (Stream<FileStorage.StoredObject> stream = storage().list()) {
			keys = stream.map(FileStorage.StoredObject::key).toList();
		}

		// then only the stored file is returned
		assertEquals(List.of(key), keys);
	}

	@Test
	@DisplayName("[media-cleanup/R2-S7] list skips a key directory it cannot read")
	void listSkipsUnreadableDirectory() throws IOException {
		// given a stored file and an unreadable key directory
		String key = "ab/cd/00000000-0000-0000-0000-000000000001";
		storage().put(key, new ByteArrayInputStream(new byte[3]));
		Path unreadable = Files.createDirectories(root.resolve("ee"));
		boolean restricted = unreadable.toFile().setReadable(false) && !Files.isReadable(unreadable);
		try {
			assumeTrue(restricted, "directory permissions are not enforced here (running as root)");

			// when list() is called
			List<String> keys;
			try (Stream<FileStorage.StoredObject> stream = storage().list()) {
				keys = stream.map(FileStorage.StoredObject::key).toList();
			}

			// then only the stored file is returned and the walk did not fail
			assertEquals(List.of(key), keys);
		}
		finally {
			unreadable.toFile().setReadable(true);
		}
	}
}
