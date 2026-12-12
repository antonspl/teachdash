package com.teachdash.sharelinks.support;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import io.restassured.response.Response;

import com.teachdash.support.TestClient;

/** Base of the course share-copy tests: the request, the course-create body, what a refusal must leave untouched and snapshots. */
public abstract class ShareCopyCourseApiTest extends ShareCopyApiTest {

	protected static final String COPY_COURSE = "/api/teacher/share/copy-course";

	protected static final Set<String> COURSE_PROPERTIES = Set.of(
			"id", "title", "instructionLanguage", "targetLanguage", "createdAt", "updatedAt");

	protected static Response copyCourse(TestClient client, String token, String title) {
		return client.post(COPY_COURSE, courseCopyRequest(token, title));
	}

	/** A body with the token and the title; a null value leaves the property out. */
	protected static Map<String, Object> courseCopyRequest(String token, String title) {
		Map<String, Object> body = new LinkedHashMap<>();
		if (token != null) {
			body.put("token", token);
		}
		if (title != null) {
			body.put("title", title);
		}
		return body;
	}

	protected static String coursePath(Object courseId) {
		return "/api/teacher/courses/" + courseId;
	}

	protected static String courseLinkPath(Object courseId) {
		return coursePath(courseId) + "/share-link";
	}

	protected static Map<String, String> error(String field, String code) {
		return Map.of("field", field, "code", code);
	}

	/** The id of the new course in a 201 response, a random id otherwise, so later steps run on and fail at THEN. */
	protected static UUID copiedCourseId(Response response) {
		if (response.statusCode() == 201) {
			return UUID.fromString(response.path("id"));
		}
		return UUID.randomUUID();
	}

	/** 201 with exactly the properties of the course-create body, created and updated at the same time. */
	protected static void assertCourseCreated(Response response) {
		response.then().statusCode(201);
		Set<String> names = new HashSet<>();
		tree(response).propertyNames().forEach(names::add);
		assertEquals(COURSE_PROPERTIES, names);
		assertEquals(response.<String>path("createdAt"), response.<String>path("updatedAt"));
	}

	/** What a refusal must leave untouched: the content tables and stored files, and the course level rows. */
	protected record CourseWritten(
			Written content,
			long courses,
			long assignments,
			long shareLinks,
			long answerMedia) {
	}

	protected CourseWritten courseWritten() {
		return new CourseWritten(
				written(),
				countRows("courses"),
				countRows("course_assignments"),
				countRows("share_links"),
				countRows("answer_media"));
	}

	/** The ids of the lessons of the course in position order. */
	protected List<UUID> lessonIdsOf(UUID courseId) {
		return jdbc.sql("select id from lessons where course_id = :course order by position")
				.param("course", courseId)
				.query(UUID.class)
				.list();
	}

	/** The stored lessons of the course with their parts and items, in position order. */
	protected List<LessonContent> lessonsOf(UUID courseId) {
		List<LessonContent> lessons = new ArrayList<>();
		for (UUID id : lessonIdsOf(courseId)) {
			lessons.add(readLesson(id));
		}
		return lessons;
	}

	/** The first lesson of the course, or an empty lesson with a random id (so a request on it ends in 404). */
	protected LessonContent firstLessonOf(UUID courseId) {
		List<UUID> ids = lessonIdsOf(courseId);
		return readLesson(ids.isEmpty() ? UUID.randomUUID() : ids.get(0));
	}

	protected record FileState(
			MediaRow row,
			String bytesSha256) {
	}

	/** A course as stored: titles, payloads, row ids, and the row and the bytes of every file its items link. */
	protected record CourseSnapshot(
			String title,
			List<LessonContent> lessons,
			List<FileState> files) {
	}

	protected CourseSnapshot snapshot(UUID courseId) {
		List<String> titles = jdbc.sql("select title from courses where id = :id")
				.param("id", courseId).query(String.class).list();
		Set<UUID> mediaIds = new HashSet<>(jdbc.sql("""
				select im.media_id from item_media im
				join items i on i.id = im.item_id
				join parts p on p.id = i.part_id
				join lessons l on l.id = p.lesson_id
				where l.course_id = :course
				""").param("course", courseId).query(UUID.class).list());
		List<FileState> files = new ArrayList<>();
		for (MediaRow row : mediaRows()) {
			if (mediaIds.contains(row.id())) {
				files.add(new FileState(row,
						bytesExist(row.storageKey()) ? sha256Hex(storedBytes(row.storageKey())) : null));
			}
		}
		return new CourseSnapshot(titles.isEmpty() ? null : titles.get(0), lessonsOf(courseId), files);
	}

	/**
	 * The copy has the lessons of the originals in the same positions with the same titles, parts and items in order
	 * (the payloads with the old media ids replaced by the new ones), all ids new and owned by the owner.
	 */
	protected void assertCopiedLessons(
			UUID copiedCourse,
			List<LessonContent> originals,
			Map<UUID, UUID> newMediaIds,
			UUID owner) {
		List<LessonContent> copies = lessonsOf(copiedCourse);
		assertEquals(originals.size(), copies.size(), "lessons of the copy");
		Set<UUID> originalIds = new HashSet<>();
		originals.forEach(original -> originalIds.addAll(original.ids()));
		for (int i = 0; i < originals.size(); i++) {
			LessonContent original = originals.get(i);
			LessonContent copy = copies.get(i);
			assertEquals(original.title(), copy.title());
			assertEquals(original.position(), copy.position());
			assertEquals(shapeWithMedia(atVersionOne(original), newMediaIds), shapeWithMedia(copy, Map.of()));
			assertEquals(Set.of(owner), ownersOf(copy));
			Set<UUID> shared = new HashSet<>(copy.ids());
			shared.retainAll(originalIds);
			assertTrue(shared.isEmpty(), "ids shared with the original");
		}
	}

	/** The lesson with every item at version 1, as a copied item starts. */
	private static LessonContent atVersionOne(LessonContent lesson) {
		List<PartContent> parts = lesson.parts().stream()
				.map(part -> new PartContent(
						part.id(),
						part.title(),
						part.position(),
						part.items().stream()
								.map(item -> new ItemContent(
										item.id(),
										item.type(),
										item.title(),
										item.payload(),
										item.position(),
										1))
								.toList()))
				.toList();
		return new LessonContent(lesson.id(), lesson.title(), lesson.position(), parts);
	}
}
