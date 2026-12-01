package com.teachdash.media.persistence;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.teachdash.media.domain.MediaFile;

@Repository
public class MediaFileRepository {

	private static final RowMapper<MediaFile> MEDIA_FILE = (rs, row) -> new MediaFile(
				rs.getObject("id", UUID.class),
				rs.getObject("teacher_id", UUID.class),
				rs.getString("kind"),
				rs.getString("content_type"),
				rs.getLong("size_bytes"),
				rs.getString("sha256"),
				rs.getString("storage_key"),
				rs.getTimestamp("created_at").toInstant());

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

	/** The file for its owner teacher, or for a student with access to a lesson whose item uses it. */
	public Optional<MediaFile> findReadable(UUID id, UUID userId) {
		return jdbc.sql("""
				select m.id, m.teacher_id, m.kind, m.content_type, m.size_bytes, m.sha256, m.storage_key, m.created_at
				from media_files m
				where m.id = :id
				  and (m.teacher_id = :user
				       or exists (
				           select 1
				           from item_media im
				           join items i on i.id = im.item_id
				           join parts p on p.id = i.part_id
				           join lessons l on l.id = p.lesson_id
				           join courses c on c.id = l.course_id
				           join lesson_access la on la.lesson_id = l.id and la.course_id = l.course_id
				           where im.media_id = m.id
				             and la.student_id = :user
				             and c.teacher_id = m.teacher_id))
				""")
				.param("id", id)
				.param("user", userId)
				.query(MEDIA_FILE)
				.optional();
	}

	public Optional<MediaFile> findByIdAndTeacher(UUID id, UUID teacherId) {
		return jdbc.sql("""
				select id, teacher_id, kind, content_type, size_bytes, sha256, storage_key, created_at
				from media_files where id = :id and teacher_id = :teacher
				""")
				.param("id", id)
				.param("teacher", teacherId)
				.query(MEDIA_FILE)
				.optional();
	}

	/** The teacher's files of the given kind among the given ids. */
	public List<MediaFile> findOwnOfKind(Collection<UUID> ids, UUID teacherId, String kind) {
		return jdbc.sql("""
				select id, teacher_id, kind, content_type, size_bytes, sha256, storage_key, created_at
				from media_files where id = any(:ids) and teacher_id = :teacher and kind = :kind
				""")
				.param("ids", ids.toArray(UUID[]::new))
				.param("teacher", teacherId)
				.param("kind", kind)
				.query(MEDIA_FILE)
				.list();
	}

	/** The teachers with at least one unreferenced file created before the cutoff. */
	public List<UUID> teachersWithCandidates(Instant cutoff) {
		return jdbc.sql("""
				select distinct m.teacher_id from media_files m
				where m.created_at < :cutoff
				  and not exists (select 1 from item_media im where im.media_id = m.id)
				""")
				.param("cutoff", Timestamp.from(cutoff))
				.query(UUID.class)
				.list();
	}

	/** The teacher's unreferenced files created before the cutoff; called under the teacher row lock. */
	public List<MediaFile> findCandidates(UUID teacherId, Instant cutoff) {
		return jdbc.sql("""
				select m.id, m.teacher_id, m.kind, m.content_type, m.size_bytes, m.sha256, m.storage_key, m.created_at
				from media_files m
				where m.teacher_id = :teacher
				  and m.created_at < :cutoff
				  and not exists (select 1 from item_media im where im.media_id = m.id)
				""")
				.param("teacher", teacherId)
				.param("cutoff", Timestamp.from(cutoff))
				.query(MEDIA_FILE)
				.list();
	}

	public void deleteByIds(Collection<UUID> ids) {
		jdbc.sql("delete from media_files where id = any(:ids)")
				.param("ids", ids.toArray(UUID[]::new))
				.update();
	}

	/** The keys among the given ones that have a row. */
	public Set<String> existingKeys(Collection<String> keys) {
		return new HashSet<>(jdbc.sql("select storage_key from media_files where storage_key in (:keys)")
				.param("keys", keys)
				.query(String.class)
				.list());
	}
}
