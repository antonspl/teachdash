package com.teachdash.jobs.persistence;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import com.teachdash.jobs.domain.ClaimResult;
import com.teachdash.jobs.domain.ClaimedJob;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The jobs table. Every time comes from the caller's clock and is cut to microseconds, what Postgres stores. */
@Repository
public class JobRepository {

	private static final String UNKNOWN_TYPE = "UNKNOWN_TYPE";

	private static final String LEASE_EXPIRED = "LEASE_EXPIRED";

	private final JdbcClient jdbc;
	private final TransactionTemplate transaction;
	private final JsonMapper mapper;

	public JobRepository(JdbcClient jdbc, PlatformTransactionManager transactionManager, JsonMapper mapper) {
		this.jdbc = jdbc;
		this.transaction = new TransactionTemplate(transactionManager);
		this.transaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
		this.mapper = mapper;
	}

	public void insert(UUID id, String type, JsonNode payload, Instant runAt, String concurrencyKey, Instant now) {
		jdbc.sql("""
				insert into jobs (id, type, payload, status, run_at, concurrency_key, created_at)
				values (:id, :type, cast(:payload as jsonb), 'queued', :runAt, :key, :now)
				""")
				.param("id", id)
				.param("type", type)
				.param("payload", payload == null ? "{}" : mapper.writeValueAsString(payload))
				.param("runAt", time(runAt))
				.param("key", concurrencyKey)
				.param("now", time(now))
				.update();
	}

	/** Fails the due queued jobs and the running jobs with an expired lease whose type is not in the set; returns how many. */
	public int failUnknownTypes(Set<String> handledTypes, Instant now) {
		String unhandled = handledTypes.isEmpty() ? "" : "and type not in (:types)";
		JdbcClient.StatementSpec statement = jdbc.sql("""
				update jobs
				set status = 'failed', last_error = :error, attempts = attempts + 1, finished_at = :now,
				    locked_until = null
				where ((status = 'queued' and run_at <= :now) or (status = 'running' and locked_until < :now)) %s
				""".formatted(unhandled))
				.param("error", UNKNOWN_TYPE)
				.param("now", time(now));
		if (!handledTypes.isEmpty()) {
			statement = statement.param("types", handledTypes);
		}
		return statement.update();
	}

	/**
	 * Claims up to {@code limit} jobs of one type under the type's advisory lock, and fails the expired jobs of the
	 * type that have no attempt left; the payload of those is erased when {@code erasePayload} is true.
	 */
	public ClaimResult claim(
			String type, int limit, int typeLimit, int keyLimit, Duration lease, boolean erasePayload, Instant now) {
		Instant nowMicros = micros(now);
		Instant lockedUntil = micros(nowMicros.plus(lease));
		return transaction.execute(status -> {
			jdbc.sql("select pg_advisory_xact_lock(hashtextextended(:type, 0))")
					.param("type", type)
					.query()
					.singleRow();
			int expired = jdbc.sql("""
					update jobs
					set status = 'failed', last_error = :error, finished_at = :now, locked_until = null,
					    payload = case when :erase then '{}'::jsonb else payload end
					where type = :type and status = 'running' and locked_until < :now and attempts >= max_attempts
					""")
					.param("error", LEASE_EXPIRED)
					.param("now", time(nowMicros))
					.param("erase", erasePayload)
					.param("type", type)
					.update();
			List<ClaimedJob> claimed = jdbc.sql("""
					with running_by_key as (
					    select concurrency_key, count(*) as running from jobs
					    where type = :type and status = 'running' and locked_until >= :now
					      and concurrency_key is not null
					    group by concurrency_key
					),
					ranked as (
					    select j.id, j.run_at, j.concurrency_key,
					           row_number() over (partition by j.concurrency_key order by j.run_at, j.id) as position,
					           coalesce(r.running, 0) as running
					    from jobs j
					    left join running_by_key r on r.concurrency_key = j.concurrency_key
					    where j.type = :type
					      and ((j.status = 'queued' and j.run_at <= :now)
					           or (j.status = 'running' and j.locked_until < :now))
					),
					eligible as (
					    select id, run_at from ranked
					    where concurrency_key is null or position + running <= :keyLimit
					    order by run_at, id
					    limit greatest(0, least(:limit, :typeLimit - (
					        select count(*) from jobs
					        where type = :type and status = 'running' and locked_until >= :now)))
					),
					picked as (
					    select j.id from jobs j join eligible e on e.id = j.id
					    where (j.status = 'queued' and j.run_at <= :now)
					       or (j.status = 'running' and j.locked_until < :now)
					    order by e.run_at, j.id
					    for update of j skip locked
					)
					update jobs
					set status = 'running', attempts = attempts + 1, locked_until = :lockedUntil
					where id in (select id from picked)
					returning id, type, payload, progress, attempts, max_attempts, concurrency_key, locked_until, run_at
					""")
					.param("type", type)
					.param("now", time(nowMicros))
					.param("keyLimit", keyLimit)
					.param("limit", limit)
					.param("typeLimit", typeLimit)
					.param("lockedUntil", time(lockedUntil))
					.query((rs, row) -> new Claimed(
							new ClaimedJob(
									rs.getObject("id", UUID.class),
									rs.getString("type"),
									mapper.readTree(rs.getString("payload")),
									rs.getString("progress") == null ? null : mapper.readTree(rs.getString("progress")),
									rs.getInt("attempts"),
									rs.getInt("max_attempts"),
									rs.getString("concurrency_key"),
									rs.getObject("locked_until", OffsetDateTime.class).toInstant()),
							rs.getObject("run_at", OffsetDateTime.class).toInstant()))
					.list()
					.stream()
					.sorted(Comparator.comparing(Claimed::runAt).thenComparing(c -> c.job().id()))
					.map(Claimed::job)
					.toList();
			return new ClaimResult(claimed, expired);
		});
	}

	private record Claimed(
			ClaimedJob job,
			Instant runAt) {
	}

	/** Marks the job done; false when the token no longer matches (the result is stale). */
	public boolean markDone(UUID id, Instant token, Instant now, boolean erasePayload) {
		return jdbc.sql("""
				update jobs
				set status = 'done', finished_at = :now, locked_until = null, last_error = null,
				    payload = case when :erase then '{}'::jsonb else payload end
				where id = :id and status = 'running' and locked_until = :token
				""")
				.param("now", time(now))
				.param("erase", erasePayload)
				.param("id", id)
				.param("token", time(token))
				.update() == 1;
	}

	public boolean markFailed(UUID id, Instant token, Instant now, String error, boolean erasePayload) {
		return jdbc.sql("""
				update jobs
				set status = 'failed', finished_at = :now, locked_until = null, last_error = :error,
				    payload = case when :erase then '{}'::jsonb else payload end
				where id = :id and status = 'running' and locked_until = :token
				""")
				.param("now", time(now))
				.param("error", error)
				.param("erase", erasePayload)
				.param("id", id)
				.param("token", time(token))
				.update() == 1;
	}

	/** Puts the job back to queued for a later run; the payload is kept. */
	public boolean markRetry(UUID id, Instant token, Instant runAt, String error) {
		return jdbc.sql("""
				update jobs
				set status = 'queued', run_at = :runAt, locked_until = null, last_error = :error
				where id = :id and status = 'running' and locked_until = :token
				""")
				.param("runAt", time(runAt))
				.param("error", error)
				.param("id", id)
				.param("token", time(token))
				.update() == 1;
	}

	/** Gives a claimed job back unrun: queued again, the attempt of the claim not counted. */
	public boolean release(UUID id, Instant token) {
		return jdbc.sql("""
				update jobs
				set status = 'queued', attempts = greatest(attempts - 1, 0), locked_until = null
				where id = :id and status = 'running' and locked_until = :token
				""")
				.param("id", id)
				.param("token", time(token))
				.update() == 1;
	}

	/** Moves the lease end; returns the stored new end, or null when the token no longer matches. */
	public Instant extendLease(UUID id, Instant token, Instant lockedUntil, Instant now) {
		Instant next = micros(lockedUntil);
		int updated = jdbc.sql("""
				update jobs set locked_until = :next
				where id = :id and status = 'running' and locked_until = :token and locked_until >= :now
				""")
				.param("next", time(next))
				.param("now", time(micros(now)))
				.param("id", id)
				.param("token", time(token))
				.update();
		return updated == 1 ? next : null;
	}

	public boolean setProgress(UUID id, Instant token, JsonNode progress, Instant now) {
		return jdbc.sql("""
				update jobs set progress = cast(:progress as jsonb)
				where id = :id and status = 'running' and locked_until = :token and locked_until >= :now
				""")
				.param("now", time(micros(now)))
				.param("progress", mapper.writeValueAsString(progress))
				.param("id", id)
				.param("token", time(token))
				.update() == 1;
	}

	/** The stored progress; empty when the job is unknown or has none. */
	public Optional<JsonNode> findProgress(UUID jobId) {
		return jdbc.sql("select progress from jobs where id = :id and progress is not null")
				.param("id", jobId)
				.query(String.class)
				.optional()
				.map(mapper::readTree);
	}

	/** Deletes finished jobs older than the cutoff; a job finished exactly at the cutoff stays. */
	public int deleteFinishedBefore(Instant cutoff) {
		return jdbc.sql("delete from jobs where status in ('done', 'failed') and finished_at < :cutoff")
				.param("cutoff", time(cutoff))
				.update();
	}

	private static Instant micros(Instant instant) {
		return instant.truncatedTo(ChronoUnit.MICROS);
	}

	private static OffsetDateTime time(Instant instant) {
		return OffsetDateTime.ofInstant(micros(instant), ZoneOffset.UTC);
	}
}
