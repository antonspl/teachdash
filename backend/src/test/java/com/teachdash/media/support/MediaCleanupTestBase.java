package com.teachdash.media.support;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.Environment;

import com.teachdash.TeachdashApplication;
import com.teachdash.media.domain.MediaCleanupService;

/**
 * Base of the media-cleanup tests: an own, emptied media directory (so counts hold and no other test's files interfere;
 * the app's own storage bean is replaced by a switchable one on that directory), a switchable FileStorage, the cleanup service, and helpers that write stored bytes and rows of a given age relative to
 * the test clock.
 */
@Import(SwitchableStorageConfig.class)
public abstract class MediaCleanupTestBase extends MediaApiTest {

	public static final Duration GRACE = Duration.ofDays(7);

	@Override
	protected Path storageRoot() {
		return Path.of(SwitchableStorageConfig.MEDIA_DIR);
	}

	@Autowired
	protected MediaCleanupService cleanup;

	@Autowired
	protected SwitchableFileStorage storage;

	@Autowired
	private Environment environment;

	@BeforeEach
	void resetStorage() {
		storage.reset();
	}

	protected void advance(Duration duration) {
		testClock().advance(duration);
	}

	/** An image file of the teacher with a row and bytes of the given size, created and last modified the given age before the clock. */
	protected MediaRow storedFile(UUID teacherId, int sizeBytes, Duration age) {
		MediaRow created = createStoredFile(teacherId, "image", "image/png", filled(sizeBytes));
		Instant at = Instant.now(clock).minus(age);
		jdbc.sql("update media_files set created_at = :at where id = :id")
				.param("at", Timestamp.from(at))
				.param("id", created.id())
				.update();
		setLastModified(created.storageKey(), at);
		return new MediaRow(created.id(), teacherId, created.kind(), created.contentType(), sizeBytes,
				created.sha256(), created.storageKey(), at);
	}

	/** Bytes under a new key of the storage layout with no row, last modified the given age before the clock; returns the key. */
	protected String bytesWithoutRow(int sizeBytes, Duration age) {
		UUID name = UUID.randomUUID();
		String hex = name.toString().replace("-", "");
		String key = hex.substring(0, 2) + "/" + hex.substring(2, 4) + "/" + name;
		fileAt(key, sizeBytes, age);
		return key;
	}

	/** A file at any key under the storage root, last modified the given age before the clock. */
	protected void fileAt(String key, int sizeBytes, Duration age) {
		Path target = storageRoot().resolve(key);
		try {
			Files.createDirectories(target.getParent());
			Files.write(target, filled(sizeBytes));
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		setLastModified(key, Instant.now(clock).minus(age));
	}

	/** Removes the bytes of a stored file, leaving its row. */
	protected void removeBytes(String key) {
		try {
			Files.deleteIfExists(storageRoot().resolve(key));
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	/** Inserts a media_files row for the key with no bytes written. */
	protected UUID insertRow(UUID teacherId, String key, int sizeBytes, Instant createdAt) {
		UUID id = UUID.randomUUID();
		jdbc.sql("""
				insert into media_files (id, teacher_id, kind, content_type, size_bytes, sha256, storage_key, created_at)
				values (:id, :teacher, 'image', 'image/png', :size, :sha256, :key, :createdAt)
				""")
				.param("id", id)
				.param("teacher", teacherId)
				.param("size", (long) sizeBytes)
				.param("sha256", sha256Hex(filled(sizeBytes)))
				.param("key", key)
				.param("createdAt", Timestamp.from(createdAt))
				.update();
		return id;
	}

	/** An image item of the teacher in the part, linked to the file, both written directly. */
	protected UUID imageItem(UUID teacherId, UUID partId, UUID mediaId, int position) {
		UUID item = createItem(teacherId, partId, "image", "{\"mediaId\":\"" + mediaId + "\"}", position);
		link(item, mediaId);
		return item;
	}

	/** An audio item of the teacher in the part, linked to the file, both written directly. */
	protected UUID audioItem(UUID teacherId, UUID partId, UUID mediaId, int position) {
		UUID item = createItem(teacherId, partId, "audio", "{\"mediaId\":\"" + mediaId + "\"}", position);
		link(item, mediaId);
		return item;
	}

	protected UUID theoryItem(UUID teacherId, UUID partId, int position) {
		return createItem(teacherId, partId, "theory", "{\"text\":\"Theory\"}", position);
	}

	protected void link(UUID itemId, UUID mediaId) {
		jdbc.sql("insert into item_media (item_id, media_id) values (:item, :media)")
				.param("item", itemId)
				.param("media", mediaId)
				.update();
	}

	protected long links(UUID mediaId) {
		return jdbc.sql("select count(*) from item_media where media_id = :media")
				.param("media", mediaId)
				.query(Long.class)
				.single();
	}

	protected boolean rowExists(UUID mediaId) {
		return jdbc.sql("select count(*) from media_files where id = :id")
				.param("id", mediaId)
				.query(Long.class)
				.single() == 1;
	}

	protected boolean bytesExist(String key) {
		return Files.isRegularFile(storageRoot().resolve(key));
	}

	/** A course, lesson and part of the teacher. */
	protected record Place(
			UUID course,
			UUID lesson,
			UUID part) {
	}

	protected Place place(UUID teacherId) {
		UUID course = createCourse(teacherId, "English B1", "en", "en");
		UUID lesson = createLesson(teacherId, course, "Present Simple", 1);
		UUID part = createPart(teacherId, lesson, "Warm-up", 1);
		return new Place(course, lesson, part);
	}

	/** A further lesson and part in the course. */
	protected Place placeInCourse(UUID teacherId, UUID course, int lessonPosition) {
		UUID lesson = createLesson(teacherId, course, "Lesson " + lessonPosition, lessonPosition);
		UUID part = createPart(teacherId, lesson, "Part", 1);
		return new Place(course, lesson, part);
	}

	/** The integers of a log message, in order. */
	protected static List<Long> numbersIn(String message) {
		List<Long> numbers = new ArrayList<>();
		Matcher matcher = Pattern.compile("\\d+").matcher(message);
		while (matcher.find()) {
			numbers.add(Long.parseLong(matcher.group()));
		}
		return numbers;
	}

	protected long advisoryLocks() {
		return jdbc.sql("""
				select count(*) from pg_locks
				where locktype = 'advisory'
				  and database = (select oid from pg_database where datname = current_database())
				""").query(Long.class).single();
	}

	/**
	 * Starts the application again in this JVM with the same database and media directory and the given properties
	 * (no test profile, a real clock); the caller closes it.
	 */
	protected ConfigurableApplicationContext startApplication(Map<String, String> properties) {
		List<String> all = new ArrayList<>(List.of(
				"server.port=0",
				"spring.main.banner-mode=off",
				"spring.datasource.url=" + environment.getProperty("spring.datasource.url"),
				"spring.datasource.username=" + environment.getProperty("spring.datasource.username"),
				"spring.datasource.password=" + environment.getProperty("spring.datasource.password"),
				"teachdash.media.dir=" + SwitchableStorageConfig.MEDIA_DIR,
				"APP_BASE_URL=" + environment.getProperty("APP_BASE_URL")));
		properties.forEach((name, value) -> all.add(name + "=" + value));
		return new SpringApplicationBuilder(TeachdashApplication.class)
				.web(WebApplicationType.SERVLET)
				.properties(all.toArray(String[]::new))
				.run();
	}

	private void setLastModified(String key, Instant at) {
		try {
			Files.setLastModifiedTime(storageRoot().resolve(key), FileTime.from(at));
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private static byte[] filled(int sizeBytes) {
		byte[] bytes = new byte[sizeBytes];
		java.util.Arrays.fill(bytes, (byte) 'x');
		return bytes;
	}
}
