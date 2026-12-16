package com.teachdash.jobs.support;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Direct insert and read of the jobs table; times are cut to microseconds as Postgres stores them. */
public final class JobRows {

	private static final JsonMapper JSON = JsonMapper.builder().build();

	/** A row to insert; every field has the default of a freshly queued job due now. */
	public static final class Spec {

		private String type = "echo";
		private String payload = "{}";
		private String status = "queued";
		private int attempts;
		private int maxAttempts = 5;
		private Instant runAt;
		private Instant lockedUntil;
		private String lastError;
		private String progress;
		private String concurrencyKey;
		private Instant createdAt;
		private Instant finishedAt;

		public Spec type(String type) {
			this.type = type;
			return this;
		}

		public Spec payload(String json) {
			this.payload = json;
			return this;
		}

		public Spec status(String status) {
			this.status = status;
			return this;
		}

		public Spec attempts(int attempts) {
			this.attempts = attempts;
			return this;
		}

		public Spec maxAttempts(int maxAttempts) {
			this.maxAttempts = maxAttempts;
			return this;
		}

		public Spec runAt(Instant runAt) {
			this.runAt = runAt;
			return this;
		}

		public Spec lockedUntil(Instant lockedUntil) {
			this.lockedUntil = lockedUntil;
			return this;
		}

		public Spec lastError(String lastError) {
			this.lastError = lastError;
			return this;
		}

		public Spec progress(String json) {
			this.progress = json;
			return this;
		}

		public Spec key(String concurrencyKey) {
			this.concurrencyKey = concurrencyKey;
			return this;
		}

		public Spec createdAt(Instant createdAt) {
			this.createdAt = createdAt;
			return this;
		}

		public Spec finishedAt(Instant finishedAt) {
			this.finishedAt = finishedAt;
			return this;
		}
	}

	/** A job row as stored. */
	public record Row(
			UUID id,
			String type,
			JsonNode payload,
			String status,
			int attempts,
			int maxAttempts,
			Instant runAt,
			Instant lockedUntil,
			String lastError,
			JsonNode progress,
			String concurrencyKey,
			Instant createdAt,
			Instant finishedAt) {
	}

	private final JdbcClient jdbc;
	private final Clock clock;

	public JobRows(JdbcClient jdbc, Clock clock) {
		this.jdbc = jdbc;
		this.clock = clock;
	}

	public static Spec job(String type) {
		return new Spec().type(type);
	}

	public static Spec job() {
		return new Spec();
	}

	public static Instant micros(Instant instant) {
		return instant.truncatedTo(ChronoUnit.MICROS);
	}

	public UUID insert(Spec spec) {
		UUID id = UUID.randomUUID();
		Instant now = clock.instant();
		jdbc.sql("""
				insert into jobs (id, type, payload, status, attempts, max_attempts, run_at, locked_until,
				                  last_error, progress, concurrency_key, created_at, finished_at)
				values (:id, :type, cast(:payload as jsonb), :status, :attempts, :maxAttempts, :runAt, :lockedUntil,
				        :lastError, cast(:progress as jsonb), :key, :createdAt, :finishedAt)
				""")
				.param("id", id)
				.param("type", spec.type)
				.param("payload", spec.payload)
				.param("status", spec.status)
				.param("attempts", spec.attempts)
				.param("maxAttempts", spec.maxAttempts)
				.param("runAt", timestamp(spec.runAt == null ? now : spec.runAt))
				.param("lockedUntil", timestamp(spec.lockedUntil))
				.param("lastError", spec.lastError)
				.param("progress", spec.progress)
				.param("key", spec.concurrencyKey)
				.param("createdAt", timestamp(spec.createdAt == null ? now : spec.createdAt))
				.param("finishedAt", timestamp(spec.finishedAt))
				.update();
		return id;
	}

	public Row read(UUID id) {
		return jdbc.sql(SELECT + " where id = :id")
				.param("id", id)
				.query(JobRows::mapRow)
				.single();
	}

	/** Every row, oldest run time first. */
	public List<Row> readAll() {
		return jdbc.sql(SELECT + " order by run_at, created_at, id").query(JobRows::mapRow).list();
	}

	public long count() {
		return jdbc.sql("select count(*) from jobs").query(Long.class).single();
	}

	public boolean exists(UUID id) {
		return jdbc.sql("select count(*) from jobs where id = :id").param("id", id).query(Long.class).single() > 0;
	}

	public long count(String type, String status) {
		return jdbc.sql("select count(*) from jobs where type = :type and status = :status")
				.param("type", type)
				.param("status", status)
				.query(Long.class)
				.single();
	}

	private static final String SELECT = """
			select id, type, payload::text as payload, status, attempts, max_attempts, run_at, locked_until,
			       last_error, progress::text as progress, concurrency_key, created_at, finished_at
			from jobs
			""";

	private static Row mapRow(java.sql.ResultSet rs, int i) throws java.sql.SQLException {
		String progress = rs.getString("progress");
		return new Row(
				rs.getObject("id", UUID.class),
				rs.getString("type"),
				JSON.readTree(rs.getString("payload")),
				rs.getString("status"),
				rs.getInt("attempts"),
				rs.getInt("max_attempts"),
				instant(rs, "run_at"),
				instant(rs, "locked_until"),
				rs.getString("last_error"),
				progress == null ? null : JSON.readTree(progress),
				rs.getString("concurrency_key"),
				instant(rs, "created_at"),
				instant(rs, "finished_at"));
	}

	private static Instant instant(java.sql.ResultSet rs, String column) throws java.sql.SQLException {
		Timestamp timestamp = rs.getTimestamp(column);
		return timestamp == null ? null : timestamp.toInstant();
	}

	private static Timestamp timestamp(Instant instant) {
		return instant == null ? null : Timestamp.from(micros(instant));
	}
}
