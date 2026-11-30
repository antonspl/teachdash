package com.teachdash.media.persistence;

import java.sql.Timestamp;
import java.util.Optional;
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

	public Optional<MediaFile> findByIdAndTeacher(UUID id, UUID teacherId) {
		return jdbc.sql("""
				select id, teacher_id, kind, content_type, size_bytes, sha256, storage_key, created_at
				from media_files where id = :id and teacher_id = :teacher
				""")
				.param("id", id)
				.param("teacher", teacherId)
				.query((rs, row) -> new MediaFile(
						rs.getObject("id", UUID.class),
						rs.getObject("teacher_id", UUID.class),
						rs.getString("kind"),
						rs.getString("content_type"),
						rs.getLong("size_bytes"),
						rs.getString("sha256"),
						rs.getString("storage_key"),
						rs.getTimestamp("created_at").toInstant()))
				.optional();
	}
}
