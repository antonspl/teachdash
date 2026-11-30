package com.teachdash.media.persistence;

import java.sql.Timestamp;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.teachdash.media.domain.MediaFile;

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

	public long usedBytes(UUID teacherId) {
		return jdbc.sql("select coalesce(sum(size_bytes), 0) from media_files where teacher_id = :teacher")
				.param("teacher", teacherId)
				.query(Long.class)
				.single();
	}
}
