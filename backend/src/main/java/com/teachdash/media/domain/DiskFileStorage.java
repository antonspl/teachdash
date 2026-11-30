package com.teachdash.media.domain;

import java.io.File;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.channels.Channels;
import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.nio.file.attribute.BasicFileAttributes;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Optional;
import java.util.stream.Stream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class DiskFileStorage implements FileStorage {

	private static final Logger log = LoggerFactory.getLogger(DiskFileStorage.class);

	private final Path root;

	public DiskFileStorage(@Value("${teachdash.media.dir:/data/media}") String root) {
		this.root = Path.of(root).toAbsolutePath().normalize();
	}

	@Override
	public Stored put(String key, InputStream content) throws IOException {
		Path target = resolve(key);
		Files.createDirectories(target.getParent());
		Path temp = Files.createTempFile(target.getParent(), "upload-", ".tmp");
		try {
			MessageDigest digest = newDigest();
			long size;
			try (DigestInputStream in = new DigestInputStream(content, digest)) {
				size = Files.copy(in, temp, StandardCopyOption.REPLACE_EXISTING);
			}
			try (FileChannel channel = FileChannel.open(temp, StandardOpenOption.WRITE)) {
				channel.force(true);
			}
			Files.move(temp, target, StandardCopyOption.ATOMIC_MOVE);
			for (Path directory = target.getParent(); directory.startsWith(root); directory = directory.getParent()) {
				syncDirectory(directory);
			}
			return new Stored(size, HexFormat.of().formatHex(digest.digest()));
		}
		catch (IOException | RuntimeException e) {
			try {
				Files.deleteIfExists(temp);
			}
			catch (IOException cleanup) {
				e.addSuppressed(cleanup);
			}
			throw e;
		}
	}

	/** Makes the move durable; some platforms cannot fsync a directory, which is tolerated. */
	private static void syncDirectory(Path directory) {
		try (FileChannel channel = FileChannel.open(directory, StandardOpenOption.READ)) {
			channel.force(true);
		}
		catch (IOException | RuntimeException e) {
			log.debug("Directory fsync is not supported here", e);
		}
	}

	@Override
	public InputStream open(String key, long offset, long length) throws IOException {
		FileChannel channel = FileChannel.open(resolve(key), StandardOpenOption.READ);
		try {
			channel.position(offset);
		}
		catch (IOException | RuntimeException e) {
			channel.close();
			throw e;
		}
		return new LimitedInputStream(Channels.newInputStream(channel), length);
	}

	@Override
	public void delete(String key) throws IOException {
		Files.deleteIfExists(resolve(key));
	}

	@Override
	public boolean exists(String key) {
		return Files.isRegularFile(resolve(key));
	}

	@Override
	public Stream<StoredObject> list() throws IOException {
		if (!Files.isDirectory(root)) {
			return Stream.empty();
		}
		return Files.walk(root)
				.map(this::describe)
				.flatMap(Optional::stream);
	}

	/** The object at the path, or nothing for a directory, a link or a file that vanished during the walk. */
	private Optional<StoredObject> describe(Path path) {
		try {
			BasicFileAttributes attributes = Files.readAttributes(path, BasicFileAttributes.class, LinkOption.NOFOLLOW_LINKS);
			if (!attributes.isRegularFile()) {
				return Optional.empty();
			}
			String key = root.relativize(path).toString().replace(File.separatorChar, '/');
			return Optional.of(new StoredObject(key, attributes.size(), attributes.lastModifiedTime().toInstant()));
		}
		catch (NoSuchFileException e) {
			return Optional.empty();
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private Path resolve(String key) {
		Path path = root.resolve(key).normalize();
		if (!path.startsWith(root) || path.equals(root)) {
			throw new IllegalArgumentException("Storage key leaves the media root");
		}
		return path;
	}

	private static MessageDigest newDigest() {
		try {
			return MessageDigest.getInstance("SHA-256");
		}
		catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}

	private static final class LimitedInputStream extends FilterInputStream {

		private long remaining;

		LimitedInputStream(InputStream in, long limit) {
			super(in);
			this.remaining = limit;
		}

		@Override
		public int read() throws IOException {
			if (remaining <= 0) {
				return -1;
			}
			int value = in.read();
			if (value >= 0) {
				remaining--;
			}
			return value;
		}

		@Override
		public int read(byte[] buffer, int off, int len) throws IOException {
			if (remaining <= 0) {
				return -1;
			}
			int read = in.read(buffer, off, (int) Math.min(len, remaining));
			if (read > 0) {
				remaining -= read;
			}
			return read;
		}

		@Override
		public long skip(long n) throws IOException {
			if (remaining <= 0) {
				return 0;
			}
			long skipped = in.skip(Math.min(n, remaining));
			if (skipped > 0) {
				remaining -= skipped;
			}
			return skipped;
		}

		@Override
		public int available() throws IOException {
			return (int) Math.min(in.available(), Math.max(remaining, 0));
		}
	}
}
