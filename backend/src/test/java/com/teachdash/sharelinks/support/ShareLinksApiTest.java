package com.teachdash.sharelinks.support;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;

import io.restassured.response.Response;

import com.teachdash.common.TokenGenerator;
import com.teachdash.sharelinks.domain.ShareLinkService;
import com.teachdash.sharelinks.domain.ShareTarget;
import com.teachdash.support.ApiTest;

/** Helpers for the share-link tests: links are stored and looked up directly, not through the endpoints. */
public abstract class ShareLinksApiTest extends ApiTest {

	@Autowired
	protected ShareLinkService shareLinks;

	protected static String courseUrl(Object courseId) {
		return "/api/teacher/courses/" + courseId + "/share-link";
	}

	protected static String lessonUrl(Object courseId, Object lessonId) {
		return "/api/teacher/courses/" + courseId + "/lessons/" + lessonId + "/share-link";
	}

	protected static String urlOf(String token) {
		return APP_BASE_URL + "/share#token=" + token;
	}

	/** A missing link gives a token that no link accepts, so the test fails at its THEN step. */
	protected static String tokenOf(Response response) {
		String link = response.path("link");
		return link == null ? "no-link" : tokenFrom(link);
	}

	/** Stores a link of the course directly and returns its plaintext token. */
	protected String insertCourseLink(UUID teacherId, UUID courseId) {
		return insertLink(teacherId, courseId, null);
	}

	/** Stores a link of the lesson directly and returns its plaintext token. */
	protected String insertLessonLink(UUID teacherId, UUID lessonId) {
		return insertLink(teacherId, null, lessonId);
	}

	private String insertLink(UUID teacherId, UUID courseId, UUID lessonId) {
		String token = TokenGenerator.generate();
		jdbc.sql("""
				insert into share_links (id, teacher_id, course_id, lesson_id, token_hash, created_at)
				values (:id, :teacher, :course, :lesson, :hash, :now)
				""")
				.param("id", UUID.randomUUID())
				.param("teacher", teacherId)
				.param("course", courseId)
				.param("lesson", lessonId)
				.param("hash", sha256Hex(token))
				.param("now", Timestamp.from(Instant.now(clock)))
				.update();
		return token;
	}

	protected long courseLinkRows(UUID courseId) {
		return jdbc.sql("select count(*) from share_links where course_id = :course")
				.param("course", courseId)
				.query(Long.class)
				.single();
	}

	protected long lessonLinkRows(UUID lessonId) {
		return jdbc.sql("select count(*) from share_links where lesson_id = :lesson")
				.param("lesson", lessonId)
				.query(Long.class)
				.single();
	}

	protected long teacherLinkRows(UUID teacherId) {
		return jdbc.sql("select count(*) from share_links where teacher_id = :teacher")
				.param("teacher", teacherId)
				.query(Long.class)
				.single();
	}

	protected Optional<ShareTarget> lookup(String token) {
		return shareLinks.findByToken(token);
	}

	protected void assertFoundCourse(String token, UUID courseId, UUID teacherId) {
		ShareTarget target = lookup(token).orElse(null);
		assertTrue(target != null, "the lookup found nothing for a valid course link");
		assertEquals(new ShareTarget(ShareTarget.Kind.COURSE, courseId, null, teacherId), target);
	}

	protected void assertFoundLesson(String token, UUID lessonId, UUID courseId, UUID teacherId) {
		ShareTarget target = lookup(token).orElse(null);
		assertTrue(target != null, "the lookup found nothing for a valid lesson link");
		assertEquals(new ShareTarget(ShareTarget.Kind.LESSON, courseId, lessonId, teacherId), target);
	}

	protected void assertNotFound(String token) {
		assertEquals(Optional.empty(), lookup(token));
	}

	protected static String sha256Hex(String value) {
		try {
			return HexFormat.of().formatHex(
					MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
		}
		catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}
}
