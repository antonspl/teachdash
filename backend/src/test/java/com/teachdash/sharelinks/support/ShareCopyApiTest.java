package com.teachdash.sharelinks.support;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import javax.sql.DataSource;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.session.jdbc.JdbcIndexedSessionRepository;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import com.teachdash.lessons.support.LessonCopyApiTest;
import com.teachdash.support.TestClient;

/**
 * Base of the share-copy tests. Links, courses, lessons, items, files and bytes are written directly, so setup never
 * depends on the endpoint under test.
 */
public abstract class ShareCopyApiTest extends LessonCopyApiTest {

	protected static final String COPY = "/api/teacher/share/copy";

	private static final Pattern UUID_TEXT = Pattern.compile(
			"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");

	@Autowired
	private JdbcIndexedSessionRepository sessionRepository;

	@Autowired
	private DataSource dataSource;

	private ShareFixtures shares;

	@BeforeEach
	void shareCopyFixtures() {
		shares = new ShareFixtures(jdbc, clock, sessionRepository);
	}

	protected UUID namedTeacher(String name, String email) {
		return createUser("TEACHER", name, email, TEACHER_PASSWORD, true);
	}

	protected String insertCourseLink(UUID teacherId, UUID courseId) {
		return shares.courseLink(teacherId, courseId);
	}

	protected String insertLessonLink(UUID teacherId, UUID lessonId) {
		return shares.lessonLink(teacherId, lessonId);
	}

	/**
	 * Runs the request while the source owner's transaction holds the lock of the course, waits until the request is
	 * blocked on a lock, then runs the owner's statement in that transaction and commits it. Returns the response.
	 */
	protected Response requestWhileOwnerHoldsCourseLock(
			UUID courseId, Callable<Response> request, String ownerSql, Object... ownerParams) throws Exception {
		return requestWhileOwnerHoldsCourseLock(courseId, request, owner -> owner.update(ownerSql, ownerParams));
	}

	/** As above, with any statements of the owner's transaction. */
	protected Response requestWhileOwnerHoldsCourseLock(
			UUID courseId, Callable<Response> request, OwnerAction ownerAction) throws Exception {
		ExecutorService executor = Executors.newSingleThreadExecutor();
		try (OwnerTransaction owner = new OwnerTransaction(dataSource, courseId)) {
			Future<Response> response = executor.submit(request);
			awaitRequestBlockedBy(owner);
			ownerAction.run(owner);
			owner.commit();
			return response.get(30, TimeUnit.SECONDS);
		}
		finally {
			executor.shutdownNow();
		}
	}

	private void awaitRequestBlockedBy(OwnerTransaction owner) throws InterruptedException {
		for (int i = 0; i < 300; i++) {
			long waiting = jdbc.sql("""
					select count(*) from pg_stat_activity a
					where cast(pg_blocking_pids(a.pid) as int[]) @> cast(array[:holder] as int[])
					""")
					.param("holder", owner.pid())
					.query(Long.class)
					.single();
			if (waiting > 0) {
				return;
			}
			Thread.sleep(100);
		}
		throw new AssertionError("The request never waited for the course lock");
	}

	/**
	 * Runs the request in the background, calls {@code whileRunning} once the storage is blocked inside a put, and
	 * releases the storage. Returns the response.
	 */
	protected Response requestWhileStorageBlocks(
			BlockingPutStorage blocking, Callable<Response> request, ThrowingRunnable whileRunning) throws Exception {
		storage.use(blocking);
		ExecutorService executor = Executors.newSingleThreadExecutor();
		try {
			Future<Response> response = executor.submit(request);
			assertTrue(blocking.awaitEntered(30), "the copy never reached the storage");
			try {
				whileRunning.run();
			}
			finally {
				blocking.release();
			}
			return response.get(30, TimeUnit.SECONDS);
		}
		finally {
			executor.shutdownNow();
		}
	}

	/** Tries to lock the user row without waiting from a separate connection; returns the SQLSTATE of the failure, or null if the lock was free. */
	protected String userRowLockFailure(UUID userId) {
		try (Connection connection = dataSource.getConnection()) {
			connection.setAutoCommit(false);
			try (PreparedStatement statement = connection
					.prepareStatement("select id from users where id = ? for update nowait")) {
				statement.setObject(1, userId);
				statement.executeQuery();
				return null;
			}
			finally {
				connection.rollback();
			}
		}
		catch (SQLException e) {
			return e.getSQLState();
		}
	}

	protected interface OwnerAction {
		void run(OwnerTransaction owner) throws SQLException;
	}

	protected interface ThrowingRunnable {
		void run() throws Exception;
	}

	/** The owner locks and edits the course and the lesson and locks the copier user row; fails after 2 seconds if a copy holds one of the locks. */
	protected void ownerEditsWithoutWaiting(UUID courseId, UUID lessonId, UUID copierId)
			throws SQLException {
		OwnerTransaction.editWithoutWaiting(dataSource, courseId, lessonId, copierId);
	}

	protected static String lessonLinkPath(Object courseId, Object lessonId) {
		return "/api/teacher/courses/" + courseId + "/lessons/" + lessonId + "/share-link";
	}

	protected static Response copyShared(TestClient client, String token, Object lessonId, Object targetCourseId) {
		return client.post(COPY, copyRequest(token, lessonId, targetCourseId));
	}

	protected static Map<String, Object> copyRequest(String token, Object lessonId, Object targetCourseId) {
		Map<String, Object> body = new LinkedHashMap<>();
		if (token != null) {
			body.put("token", token);
		}
		if (lessonId != null) {
			body.put("lessonId", lessonId.toString());
		}
		if (targetCourseId != null) {
			body.put("targetCourseId", targetCourseId.toString());
		}
		return body;
	}

	/** Deterministic bytes of the size; different seeds give different bytes (and so different SHA-256). */
	protected static byte[] bytes(int size, int seed) {
		byte[] content = new byte[size];
		for (int i = 0; i < size; i++) {
			content[i] = (byte) ((i * 31 + seed * 17) % 251);
		}
		return content;
	}

	protected MediaRow image(UUID teacherId, int size, int seed) {
		return createStoredFile(teacherId, "image", "image/png", bytes(size, seed));
	}

	protected MediaRow audio(UUID teacherId, int size, int seed) {
		return createStoredFile(teacherId, "audio", "audio/mpeg", bytes(size, seed));
	}

	/** An image item with a title, a caption and the file, linked in item_media. */
	protected UUID captionedImage(UUID teacherId, UUID partId, UUID mediaId, String title, String caption,
			int position) {
		UUID item = createItem(teacherId, partId, "image", title,
				"{\"mediaId\":\"" + mediaId + "\",\"caption\":\"" + caption + "\"}", position, 1);
		link(item, mediaId);
		return item;
	}

	/** An image lesson of the teacher: one part with one image item of a stored file of the given size and age. */
	protected record ImageLesson(
			UUID lesson,
			UUID part,
			UUID item,
			MediaRow file) {
	}

	protected ImageLesson imageLesson(UUID teacherId, UUID courseId, String title, int position, int size,
			Duration age) {
		UUID lesson = createLesson(teacherId, courseId, title, position);
		UUID part = createPart(teacherId, lesson, "Look", 1);
		MediaRow file = storedFile(teacherId, size, age);
		UUID item = imageItem(teacherId, part, file.id(), 1);
		return new ImageLesson(lesson, part, item, file);
	}

	protected List<MediaRow> rowsOf(UUID teacherId) {
		return mediaRows().stream().filter(row -> row.teacherId().equals(teacherId)).toList();
	}

	/** How many stored keys hold the same bytes as the file. */
	protected long keysWithBytesOf(MediaRow file) {
		byte[] expected = storedBytes(file.storageKey());
		return storedKeys().stream().filter(key -> Arrays.equals(expected, storedBytes(key))).count();
	}

	protected Set<UUID> idsOf(List<MediaRow> rows) {
		Set<UUID> ids = new HashSet<>();
		rows.forEach(row -> ids.add(row.id()));
		return ids;
	}

	/** The rows of the teacher that are not in the given set of ids, in creation order. */
	protected List<MediaRow> newRowsOf(UUID teacherId, Set<UUID> knownIds) {
		return rowsOf(teacherId).stream().filter(row -> !knownIds.contains(row.id())).toList();
	}

	/** The row with the same SHA-256 as the source, or null. */
	protected static MediaRow sameContent(List<MediaRow> rows, MediaRow source) {
		return rows.stream().filter(row -> row.sha256().equals(source.sha256())).findFirst().orElse(null);
	}

	/**
	 * The teacher's library holds exactly one new file per source with the same kind, content type, size and SHA-256,
	 * a new id and key and the stored bytes of the source, and the teacher's items refer to exactly those new files.
	 */
	protected void assertCompleteCopiesOf(UUID teacherId, MediaRow... sources) {
		List<MediaRow> copies = rowsOf(teacherId);
		assertEquals(sources.length, copies.size());
		Set<UUID> copyIds = new HashSet<>();
		for (MediaRow source : sources) {
			MediaRow copy = sameContent(copies, source);
			assertNotNull(copy, "no copy of " + source.id());
			assertNotEquals(source.id(), copy.id());
			assertNotEquals(source.storageKey(), copy.storageKey());
			assertEquals(source.kind(), copy.kind());
			assertEquals(source.contentType(), copy.contentType());
			assertEquals(source.sizeBytes(), copy.sizeBytes());
			assertArrayEquals(storedBytes(source.storageKey()), storedBytes(copy.storageKey()));
			assertEquals(source.sha256(), sha256Hex(storedBytes(copy.storageKey())));
			copyIds.add(copy.id());
		}
		Set<UUID> referred = new HashSet<>(jdbc.sql("""
				select im.media_id from item_media im join items i on i.id = im.item_id where i.teacher_id = :teacher
				""")
				.param("teacher", teacherId)
				.query(UUID.class)
				.list());
		assertEquals(copyIds, referred);
	}

	protected Set<UUID> itemMediaIds(UUID itemId) {
		return new HashSet<>(jdbc.sql("select media_id from item_media where item_id = :item")
				.param("item", itemId)
				.query(UUID.class)
				.list());
	}

	/** Every UUID in the payload text (payloads hold media ids and nothing else that looks like a UUID). */
	protected static Set<UUID> payloadIds(JsonNode payload) {
		Set<UUID> ids = new HashSet<>();
		Matcher matcher = UUID_TEXT.matcher(payload.toString());
		while (matcher.find()) {
			ids.add(UUID.fromString(matcher.group()));
		}
		return ids;
	}

	protected Set<UUID> ownersOf(LessonContent content) {
		Set<UUID> owners = new HashSet<>();
		owners.addAll(jdbc.sql("select teacher_id from lessons where id = :id").param("id", content.id())
				.query(UUID.class).list());
		for (PartContent part : content.parts()) {
			owners.addAll(jdbc.sql("select teacher_id from parts where id = :id").param("id", part.id())
					.query(UUID.class).list());
			for (ItemContent item : part.items()) {
				owners.addAll(jdbc.sql("select teacher_id from items where id = :id").param("id", item.id())
						.query(UUID.class).list());
			}
		}
		return owners;
	}

	/**
	 * Titles, positions, types, titles, payloads and versions of the parts and items, with no ids; every old media id
	 * in the payloads replaced by its new id from the map.
	 */
	protected static List<Object> shapeWithMedia(LessonContent content, Map<UUID, UUID> newIds) {
		List<Object> parts = new ArrayList<>();
		for (PartContent part : content.parts()) {
			List<Object> items = new ArrayList<>();
			for (ItemContent item : part.items()) {
				String payload = item.payload().toString();
				for (Map.Entry<UUID, UUID> entry : newIds.entrySet()) {
					payload = payload.replace(entry.getKey().toString(), entry.getValue().toString());
				}
				items.add(Arrays.asList(item.type(), item.title(), json(payload), item.position(), item.version()));
			}
			parts.add(Arrays.asList(part.title(), part.position(), items));
		}
		return parts;
	}

	/** What a refusal must leave untouched: the row counts of the content tables and the stored files. */
	protected record Written(
			long lessons,
			long parts,
			long items,
			long itemMedia,
			long mediaFiles,
			long lessonAccess,
			long answers,
			List<String> storedKeys) {
	}

	protected Written written() {
		return new Written(
				countRows("lessons"),
				countRows("parts"),
				countRows("items"),
				countRows("item_media"),
				countRows("media_files"),
				countRows("lesson_access"),
				countRows("answers"),
				storedKeys());
	}

	protected static JsonNode bodyOf(Response response) {
		ObjectNode node = (ObjectNode) tree(response);
		node.remove("instance");
		return node;
	}

	/** Every response is a 404 NOT_FOUND with no errors property, equal apart from instance, naming none of the texts. */
	protected static void assertUniformNotFound(List<Response> responses, String... absent) {
		for (Response response : responses) {
			response.then().statusCode(404)
					.body("code", equalTo("NOT_FOUND"))
					.body("$", not(hasKey("errors")));
			assertEquals(bodyOf(responses.get(0)), bodyOf(response));
			assertNoText(response, absent);
		}
	}

	protected static void assertConflict(Response response, String code) {
		response.then().statusCode(409)
				.body("code", equalTo(code))
				.body("$", not(hasKey("errors")));
	}

	protected static void assertValidationFailed(Response response, String field) {
		response.then().statusCode(400)
				.body("code", equalTo("VALIDATION_FAILED"))
				.body("errors.field", org.hamcrest.Matchers.hasItem(field));
	}

	protected static void assertNoText(Response response, String... texts) {
		for (String text : texts) {
			assertFalse(response.asString().contains(text), "body has " + text);
		}
	}

	/** 201 with exactly the lesson-create properties. */
	protected static void assertLessonCreated(Response response) {
		response.then().statusCode(201);
		java.util.Set<String> names = new HashSet<>();
		tree(response).propertyNames().forEach(names::add);
		assertEquals(LESSON_PROPERTIES, names);
	}

	protected static <T> T present(T value, String what) {
		assertNotNull(value, what);
		return value;
	}
}
