package com.teachdash.sharelinks.support;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.session.Session;
import org.springframework.session.SessionRepository;
import org.springframework.session.jdbc.JdbcIndexedSessionRepository;

import com.teachdash.common.TokenGenerator;
import com.teachdash.sharelinks.domain.ShareGrants;
import com.teachdash.support.TestClient;

/** Share links written directly, and the share grants of a session read and written in the session store. */
public final class ShareFixtures {

	private final JdbcClient jdbc;

	private final Clock clock;

	private final JdbcIndexedSessionRepository sessions;

	public ShareFixtures(JdbcClient jdbc, Clock clock, JdbcIndexedSessionRepository sessions) {
		this.jdbc = jdbc;
		this.clock = clock;
		this.sessions = sessions;
	}

	public String courseLink(UUID teacherId, UUID courseId) {
		return insertLink(teacherId, courseId, null);
	}

	public String lessonLink(UUID teacherId, UUID lessonId) {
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

	/** Replaces the grants of the client's session with the hashes of the tokens, oldest first. */
	public void grant(TestClient client, String... tokens) {
		Session session = session(client);
		List<String> hashes = new ArrayList<>();
		for (String token : tokens) {
			hashes.add(sha256Hex(token));
		}
		session.setAttribute(ShareGrants.SESSION_ATTRIBUTE, hashes);
		save(session);
	}

	/** The session of the client as stored, or null when it is gone. */
	public Session session(TestClient client) {
		String id = new String(Base64.getDecoder().decode(client.cookie("SESSION")), StandardCharsets.UTF_8);
		return sessions.findById(id);
	}

	public static String sha256Hex(String value) {
		try {
			return HexFormat.of().formatHex(
					MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
		}
		catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}

	@SuppressWarnings({ "unchecked", "rawtypes" })
	private void save(Session session) {
		((SessionRepository) sessions).save(session);
	}
}
