package com.teachdash.media.domain;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.Stream;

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
	protected long fileCount() {
		try (Stream<Path> paths = Files.walk(root)) {
			return paths.filter(Files::isRegularFile).count();
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
