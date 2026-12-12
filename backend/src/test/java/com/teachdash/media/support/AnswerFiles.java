package com.teachdash.media.support;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import org.springframework.jdbc.core.simple.JdbcClient;

import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/**
 * Writes and reads answer files and their links by direct SQL and file writes, so that setup never depends on the upload
 * endpoint or on the answers endpoint. A file with a null student is a library file of the teacher.
 */
public final class AnswerFiles {

	public static final String UPLOAD = "/api/student/media";

	private static final Pattern STORED_KEY = Pattern
			.compile("[0-9a-f]{2}/[0-9a-f]{2}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");

	/** A media_files row as stored; studentId is null for a library file. */
	public record Row(
			UUID id,
			UUID teacherId,
			UUID studentId,
			String kind,
			String contentType,
			long sizeBytes,
			String sha256,
			String storageKey,
			Instant createdAt) {
	}

	/** An answer_media row. */
	public record Link(
			UUID studentId,
			UUID itemId,
			UUID mediaId) {
	}

	private final JdbcClient jdbc;

	private final Clock clock;

	private final Path root;

	public AnswerFiles(JdbcClient jdbc, Clock clock, Path root) {
		this.jdbc = jdbc;
		this.clock = clock;
		this.root = root;
	}

	/** Uploads the bytes as the part file of the student endpoint. */
	public static Response upload(TestClient student, byte[] content) {
		return student.postMultipart(UPLOAD, "file", "recording.webm", "audio/webm", content);
	}

	/** Uploads the bytes as the part file of the student endpoint, with the given file name and declared content type. */
	public static Response uploadImage(TestClient student, byte[] content, String fileName, String contentType) {
		return student.postMultipart(UPLOAD, "file", fileName, contentType, content);
	}

	public static String sha256Hex(byte[] content) {
		try {
			return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content));
		}
		catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}

	/** An answer file of the student (audio/webm) created now: bytes under a new key and the row. */
	public Row create(UUID studentId, UUID teacherId, byte[] content) {
		return create(studentId, teacherId, content, "audio/webm", Instant.now(clock));
	}

	public Row create(UUID studentId, UUID teacherId, byte[] content, String contentType, Instant createdAt) {
		return store(studentId, teacherId, "audio", contentType, content, createdAt);
	}

	/** An image answer file of the student created now, with the content type of its bytes. */
	public Row createImage(UUID studentId, UUID teacherId, byte[] content, String contentType) {
		return store(studentId, teacherId, "image", contentType, content, Instant.now(clock));
	}

	/** A library image file of the teacher (no student) created at the given time. */
	public Row createLibraryImage(UUID teacherId, byte[] content, String contentType, Instant createdAt) {
		return store(null, teacherId, "image", contentType, content, createdAt);
	}

	/** A library audio file of the teacher (no student) created at the given time. */
	public Row createLibrary(UUID teacherId, byte[] content, Instant createdAt) {
		return store(null, teacherId, "audio", "audio/mpeg", content, createdAt);
	}

	private Row store(UUID studentId, UUID teacherId, String kind, String contentType, byte[] content,
			Instant createdAt) {
		UUID id = UUID.randomUUID();
		UUID name = UUID.randomUUID();
		String hex = name.toString().replace("-", "");
		String key = hex.substring(0, 2) + "/" + hex.substring(2, 4) + "/" + name;
		Path target = root.resolve(key);
		try {
			Files.createDirectories(target.getParent());
			Files.write(target, content);
			Files.setLastModifiedTime(target, FileTime.from(createdAt));
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		String sha256 = sha256Hex(content);
		jdbc.sql("""
				insert into media_files (id, teacher_id, student_id, kind, content_type, size_bytes, sha256, storage_key, created_at)
				values (:id, :teacher, :student, :kind, :contentType, :size, :sha256, :key, :createdAt)
				""")
				.param("id", id)
				.param("teacher", teacherId)
				.param("student", studentId)
				.param("kind", kind)
				.param("contentType", contentType)
				.param("size", (long) content.length)
				.param("sha256", sha256)
				.param("key", key)
				.param("createdAt", Timestamp.from(createdAt))
				.update();
		return new Row(id, teacherId, studentId, kind, contentType, content.length, sha256, key, createdAt);
	}

	/** The student's answer to the item, stored as {"mediaId": file} (the student must be assigned to the item's course). */
	public void answer(UUID studentId, UUID itemId, UUID mediaId) {
		jdbc.sql("""
				insert into answers (student_id, item_id, course_id, item_type, result, answer, item_version,
				                     item_snapshot, submitted_at)
				select :student, i.id, l.course_id, i.type, 'unchecked', cast(:answer as jsonb), i.version,
				       jsonb_build_object('type', i.type, 'title', i.title, 'payload', i.payload), :now
				from items i
				join parts p on p.id = i.part_id
				join lessons l on l.id = p.lesson_id
				where i.id = :item
				""")
				.param("student", studentId)
				.param("item", itemId)
				.param("answer", "{\"mediaId\": \"" + mediaId + "\"}")
				.param("now", Timestamp.from(Instant.now(clock)))
				.update();
	}

	/** The student's answer to the item, stored as {"mediaIds": [...]} in the given order. */
	public void photoAnswer(UUID studentId, UUID itemId, List<UUID> mediaIds) {
		StringBuilder answer = new StringBuilder("{\"mediaIds\": [");
		for (int i = 0; i < mediaIds.size(); i++) {
			answer.append(i == 0 ? "" : ", ").append('"').append(mediaIds.get(i)).append('"');
		}
		answer.append("]}");
		jdbc.sql("""
				insert into answers (student_id, item_id, course_id, item_type, result, answer, item_version,
				                     item_snapshot, submitted_at)
				select :student, i.id, l.course_id, i.type, 'unchecked', cast(:answer as jsonb), i.version,
				       jsonb_build_object('type', i.type, 'title', i.title, 'payload', i.payload), :now
				from items i
				join parts p on p.id = i.part_id
				join lessons l on l.id = p.lesson_id
				where i.id = :item
				""")
				.param("student", studentId)
				.param("item", itemId)
				.param("answer", answer.toString())
				.param("now", Timestamp.from(Instant.now(clock)))
				.update();
	}

	/** Image answer files of the student (PNG), linked by the student's answer to the item, all written directly. */
	public List<Row> linkedImages(UUID studentId, UUID teacherId, UUID itemId, byte[]... contents) {
		List<Row> rows = new java.util.ArrayList<>();
		for (byte[] content : contents) {
			rows.add(createImage(studentId, teacherId, content, "image/png"));
		}
		photoAnswer(studentId, itemId, rows.stream().map(Row::id).toList());
		for (Row row : rows) {
			link(studentId, itemId, row.id());
		}
		return rows;
	}

	public void link(UUID studentId, UUID itemId, UUID mediaId) {
		jdbc.sql("insert into answer_media (student_id, item_id, media_id) values (:student, :item, :media)")
				.param("student", studentId)
				.param("item", itemId)
				.param("media", mediaId)
				.update();
	}

	/** An answer file linked by the student's answer to the item, all written directly. */
	public Row linkedFile(UUID studentId, UUID teacherId, UUID itemId, byte[] content) {
		Row file = create(studentId, teacherId, content);
		answer(studentId, itemId, file.id());
		link(studentId, itemId, file.id());
		return file;
	}

	public List<Row> rows() {
		return jdbc.sql("""
				select id, teacher_id, student_id, kind, content_type, size_bytes, sha256, storage_key, created_at
				from media_files order by created_at, id
				""")
				.query((rs, i) -> new Row(
						rs.getObject("id", UUID.class),
						rs.getObject("teacher_id", UUID.class),
						rs.getObject("student_id", UUID.class),
						rs.getString("kind"),
						rs.getString("content_type"),
						rs.getLong("size_bytes"),
						rs.getString("sha256"),
						rs.getString("storage_key"),
						rs.getTimestamp("created_at").toInstant()))
				.list();
	}

	public Optional<Row> find(UUID id) {
		return rows().stream().filter(row -> row.id().equals(id)).findFirst();
	}

	public boolean rowExists(UUID id) {
		return find(id).isPresent();
	}

	public List<Link> links() {
		return jdbc.sql("select student_id, item_id, media_id from answer_media order by student_id, item_id, media_id")
				.query((rs, i) -> new Link(
						rs.getObject("student_id", UUID.class),
						rs.getObject("item_id", UUID.class),
						rs.getObject("media_id", UUID.class)))
				.list();
	}

	public long linkCount(UUID mediaId) {
		return links().stream().filter(link -> link.mediaId().equals(mediaId)).count();
	}

	/** The sum of the sizes of the student's answer files. */
	public long usedBytes(UUID studentId) {
		return jdbc.sql("select coalesce(sum(size_bytes), 0) from media_files where student_id = :student")
				.param("student", studentId)
				.query(Long.class)
				.single();
	}

	public boolean bytesExist(Row file) {
		return Files.isRegularFile(root.resolve(file.storageKey()));
	}

	public byte[] bytesOf(Row file) {
		try {
			return Files.readAllBytes(root.resolve(file.storageKey()));
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	/** The keys of the stored files (ab/cd/uuid), sorted. */
	public List<String> storedKeys() {
		return regularFiles().filter(key -> STORED_KEY.matcher(key).matches()).toList();
	}

	/** Every other file under the root: temp files of writes in progress or left behind, sorted. */
	public List<String> tempFiles() {
		return regularFiles().filter(key -> !STORED_KEY.matcher(key).matches()).toList();
	}

	/** Removes every file under the root and leaves the root itself. */
	public void emptyRoot() {
		try {
			Files.createDirectories(root);
			try (Stream<Path> paths = Files.walk(root)) {
				for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) {
					if (!path.equals(root)) {
						Files.delete(path);
					}
				}
			}
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private Stream<String> regularFiles() {
		try (Stream<Path> paths = Files.walk(root)) {
			return paths.filter(Files::isRegularFile)
					.map(path -> root.relativize(path).toString())
					.sorted()
					.toList()
					.stream();
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
