package com.teachdash.media.support;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

import com.teachdash.media.domain.DiskFileStorage;

/** Makes the FileStorage bean switchable, so a cleanup test can swap in a failing, blocking or in-memory storage. */
@TestConfiguration(proxyBeanMethods = false)
public class SwitchableStorageConfig {

	/** The media directory of the cleanup tests: its own, so counts hold; only this directory is emptied. */
	public static final String MEDIA_DIR = createDir();

	private static String createDir() {
		try {
			Path dir = Files.createTempDirectory("teachdash-cleanup-test-");
			Runtime.getRuntime().addShutdownHook(new Thread(() -> deleteRecursively(dir)));
			return dir.toString();
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private static void deleteRecursively(Path dir) {
		try (var paths = Files.walk(dir)) {
			paths.sorted(Comparator.reverseOrder()).forEach(path -> path.toFile().delete());
		}
		catch (IOException e) {
			// best effort at JVM exit
		}
	}

	@Bean
	@Primary
	SwitchableFileStorage switchableStorage() {
		return new SwitchableFileStorage(new DiskFileStorage(MEDIA_DIR));
	}
}
