package com.teachdash.media.domain;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.sql.Connection;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.LockSupport;

import javax.sql.DataSource;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import com.teachdash.media.support.AnswerFiles.Link;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.media.support.MediaCleanupTestBase;
import com.teachdash.media.support.RecordingFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** media-cleanup R1-S15, with a second connection holding the teacher's row lock. */
class MediaCleanupAnswerRaceTest extends MediaCleanupTestBase {

	private static final Duration OLD = Duration.ofDays(8);

	@Autowired
	private DataSource dataSource;

	/** The sessions waiting for a lock, directly or through another waiter, behind the session with the given pid. */
	private long waiters(int holderPid) {
		return jdbc.sql("""
				with recursive waiting(pid) as (
				    select a.pid from pg_stat_activity a
				    where cast(pg_blocking_pids(a.pid) as int[]) @> cast(array[:holder] as int[])
				  union
				    select a.pid from pg_stat_activity a join waiting w
				      on cast(pg_blocking_pids(a.pid) as int[]) @> cast(array[w.pid] as int[])
				)
				select count(*) from waiting
				""").param("holder", holderPid).query(Long.class).single();
	}

	/** Polls until the expected number of sessions queue behind the holder; false on timeout or when a future ended early. */
	private boolean awaitWaiters(int holderPid, long expected, Future<?>... futures) {
		long deadline = System.nanoTime() + Duration.ofSeconds(20).toNanos();
		while (System.nanoTime() < deadline) {
			if (waiters(holderPid) >= expected) {
				return true;
			}
			for (Future<?> future : futures) {
				if (future.isDone()) {
					return false;
				}
			}
			LockSupport.parkNanos(Duration.ofMillis(5).toNanos());
		}
		return false;
	}

	private record Outcome(
			boolean firstWaited,
			boolean secondWaited,
			Response submit,
			Throwable runFailure) {
	}

	private Throwable runCatching() {
		try {
			cleanup.run();
			return null;
		}
		catch (RuntimeException e) {
			return e;
		}
	}

	/** Holds the teacher's row lock, starts the two in the given order, waits for each to queue, releases the lock. */
	private Outcome race(UUID teacher, boolean runFirst, TestClient client, String answerPath, UUID mediaId)
			throws Exception {
		ExecutorService pool = Executors.newFixedThreadPool(2);
		try (Connection holder = dataSource.getConnection()) {
			holder.setAutoCommit(false);
			try (var statement = holder.prepareStatement("select id from users where id = ? for update")) {
				statement.setObject(1, teacher);
				statement.executeQuery();
			}
			int holderPid;
			try (var statement = holder.createStatement(); var rs = statement.executeQuery("select pg_backend_pid()")) {
				rs.next();
				holderPid = rs.getInt(1);
			}
			String body = "{\"mediaId\": \"" + mediaId + "\"}";
			Future<Throwable> run;
			Future<Response> submit;
			boolean firstWaited;
			boolean secondWaited;
			if (runFirst) {
				run = pool.submit(this::runCatching);
				firstWaited = awaitWaiters(holderPid, 1, run);
				submit = pool.submit(() -> client.put(answerPath, body));
				secondWaited = awaitWaiters(holderPid, 2, run, submit);
			}
			else {
				submit = pool.submit(() -> client.put(answerPath, body));
				firstWaited = awaitWaiters(holderPid, 1, submit);
				run = pool.submit(this::runCatching);
				secondWaited = awaitWaiters(holderPid, 2, run, submit);
			}
			holder.rollback();
			return new Outcome(firstWaited, secondWaited, submit.get(30, TimeUnit.SECONDS),
					run.get(30, TimeUnit.SECONDS));
		}
		finally {
			pool.shutdownNow();
		}
	}

	@Test
	@DisplayName("[media-cleanup/R1-S15] A student submitting an answer while a run deletes the file gets the link or a validation error, never 500")
	void aSubmitRacingTheRunGetsTheLinkOrAValidationError() throws Exception {
		// given an answer file F of Anna (a student of teacher A) older than the grace and unlinked, a voice-recording item in a lesson open for Anna
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		Place place = place(teacher);
		UUID anna = createUser("STUDENT", "Anna", "anna@example.com", "student-pass-1", true);
		assignStudent(teacher, anna);
		assignCourse(place.course(), anna);
		jdbc.sql("insert into lesson_access (course_id, student_id, lesson_id, opened_at) values (:c, :s, :l, :now)")
				.param("c", place.course()).param("s", anna).param("l", place.lesson())
				.param("now", Timestamp.from(Instant.now(clock))).update();
		UUID item = createItem(teacher, place.part(), "voice-recording",
				"{\"prompt\":\"Read.\",\"timeLimitSeconds\":60}", 1);
		String path = "/api/student/courses/" + place.course() + "/lessons/" + place.lesson() + "/items/" + item
				+ "/answer";
		TestClient client = loggedInAs("anna@example.com");
		Instant old = Instant.now(clock).minus(OLD);
		Row forRunFirst = answerFiles().create(anna, teacher, RecordingFixtures.webm(300), "audio/webm", old);

		// when (case a) a second connection holds the teacher's row lock, the run is started and waits for the lock, then Anna's submit of F is started and also waits, then the lock is released
		Outcome runFirst = race(teacher, true, client, path, forRunFirst.id());
		List<Link> linksAfterA = answerFiles().links();
		// and (case b) the same, but the submit is started first and the run second, on a file created after case a
		Row forSubmitFirst = answerFiles().create(anna, teacher, RecordingFixtures.webm(300), "audio/webm", old);
		Outcome submitFirst = race(teacher, false, client, path, forSubmitFirst.id());

		// then in case a the run goes first and the response is 400 VALIDATION_FAILED with errors exactly mediaId INVALID_FORMAT
		assertTrue(runFirst.firstWaited() && runFirst.secondWaited(), "both waited for the lock in case a");
		assertNull(runFirst.runFailure());
		runFirst.submit().then().statusCode(400)
				.body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(Map.of("field", "mediaId", "code", "INVALID_FORMAT"))));
		// and F is gone (row and bytes)
		assertFalse(answerFiles().rowExists(forRunFirst.id()));
		assertFalse(answerFiles().bytesExist(forRunFirst));
		assertEquals(List.of(), linksAfterA);
		// and in case b the response is 200 unchecked with the link and F keeps its row, its bytes and its link
		assertTrue(submitFirst.firstWaited() && submitFirst.secondWaited(), "both waited for the lock in case b");
		assertNull(submitFirst.runFailure());
		submitFirst.submit().then().statusCode(200).body("result", equalTo("unchecked"));
		assertTrue(answerFiles().rowExists(forSubmitFirst.id()));
		assertTrue(answerFiles().bytesExist(forSubmitFirst));
		assertEquals(1, answerFiles().linkCount(forSubmitFirst.id()));
	}
}
