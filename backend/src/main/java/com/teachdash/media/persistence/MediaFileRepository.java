package com.teachdash.media.persistence;

import java.sql.Timestamp;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.teachdash.media.domain.MediaFile;

// STUB: pass 1 only has insert, so a test double can fail it; the scoped queries come in task 3.3.
@Repository
public class MediaFileRepository {

	private final JdbcClient jdbc;

	public MediaFileRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public void insert(MediaFile file) {
		jdbc.sql("""
				insert into media_files (id, teacher_id, kind, content_type, size_bytes, sha256, storage_key, created_at)
				values (:id, :teacher, :kind, :contentType, :size, :sha256, :key, :createdAt)
				""")
				.param("id", file.id())
				.param("teacher", file.teacherId())
				.param("kind", file.kind())
				.param("contentType", file.contentType())
				.param("size", file.sizeBytes())
				.param("sha256", file.sha256())
				.param("key", file.storageKey())
				.param("createdAt", Timestamp.from(file.createdAt()))
				.update();
	}
}
