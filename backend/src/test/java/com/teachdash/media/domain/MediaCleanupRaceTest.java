package com.teachdash.media.domain;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.sql.Connection;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import javax.sql.DataSource;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import com.teachdash.media.support.MediaCleanupTestBase;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** media-cleanup R1-S7 on the full server in its own context, with a second connection holding the teacher's row lock. */
class MediaCleanupRaceTest extends MediaCleanupTestBase {

	private static final Duration OLD = Duration.ofDays(8);

	@Autowired
	private DataSource dataSource;

	/** The sessions waiting for a row lock on users, other than this one. */
	private long waiters() {
		return jdbc.sql("""
				select count(*) from pg_stat_activity
				where wait_event_type = 'Lock'
				  and datname = current_database()
				  and pid <> pg_backend_pid()
				  and query ilike '%users%for update%'
				""").query(Long.class).single();
	}

	private boolean awaitWaiters(long expected) throws InterruptedException {
		long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
		while (System.nanoTime() < deadline) {
			if (waiters() >= expected) {
				return true;
			}
			Thread.sleep(20);
		}
		return false;
	}

	private record Outcome(boolean firstWaited, boolean secondWaited, Response attach, Throwable runFailure) {
	}

	/** Holds the teacher's row lock, starts the two in the given order, waits for each to queue, releases the lock. */
	private Outcome race(UUID teacher, boolean runFirst, TestClient client, String itemsUrl, UUID mediaId) throws Exception {
		ExecutorService pool = Executors.newFixedThreadPool(2);
		try (Connection holder = dataSource.getConnection()) {
			holder.setAutoCommit(false);
			try (var statement = holder.prepareStatement("select id from users where id = ? for update")) {
				statement.setObject(1, teacher);
				statement.executeQuery();
			}
			Future<Throwable> run = null;
			Future<Response> attach = null;
			boolean firstWaited;
			boolean secondWaited;
			if (runFirst) {
				run = pool.submit(this::runCatching);
				firstWaited = awaitWaiters(1);
				attach = pool.submit(() -> client.post(itemsUrl, imageBody(mediaId)));
				secondWaited = awaitWaiters(2);
			}
			else {
				attach = pool.submit(() -> client.post(itemsUrl, imageBody(mediaId)));
				firstWaited = awaitWaiters(1);
				run = pool.submit(this::runCatching);
				secondWaited = awaitWaiters(2);
			}
			holder.rollback();
			return new Outcome(firstWaited, secondWaited, attach.get(30, TimeUnit.SECONDS), run.get(30, TimeUnit.SECONDS));
		}
		finally {
			pool.shutdownNow();
		}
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

	private static Map<String, Object> imageBody(UUID mediaId) {
		return Map.of("type", "image", "payload", Map.of("mediaId", mediaId.toString()));
	}

	@Test
	@DisplayName("[media-cleanup/R1-S7] A teacher attaching a file while a run deletes it gets the link or a validation error, never 500")
	void anAttachRacingTheRunGetsTheLinkOrAValidationError() throws Exception {
		// given teacher A with two unreferenced image files older than the grace and a part for the items
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		Place place = place(teacher);
		String items = "/api/teacher/courses/" + place.course() + "/lessons/" + place.lesson()
				+ "/parts/" + place.part() + "/items";
		TestClient client = loggedInAs("a@example.com");
		MediaRow forRunFirst = storedFile(teacher, 100, OLD);
		MediaRow forAttachFirst = storedFile(teacher, 100, OLD);

		// when (case a) a second connection holds the teacher's row lock, the run starts and waits, the add request starts and also waits, and the lock is released
		Outcome runFirst = race(teacher, true, client, items, forRunFirst.id());
		// and (case b) the same with the add request first and the run second
		Outcome attachFirst = race(teacher, false, client, items, forAttachFirst.id());

		// then in case a the run went first: 400 VALIDATION_FAILED on payload.mediaId INVALID_FORMAT and the file is gone (row and bytes)
		assertTrue(runFirst.firstWaited() && runFirst.secondWaited(), "both waited for the lock in case a");
		assertEquals(null, runFirst.runFailure());
		runFirst.attach().then().statusCode(400)
				.body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(Map.of("field", "payload.mediaId", "code", "INVALID_FORMAT"))));
		assertFalse(rowExists(forRunFirst.id()));
		assertFalse(bytesExist(forRunFirst.storageKey()));
		// and in case b the add request went first: 201 with the link and the file keeps its row, its bytes and its link
		assertTrue(attachFirst.firstWaited() && attachFirst.secondWaited(), "both waited for the lock in case b");
		assertEquals(null, attachFirst.runFailure());
		attachFirst.attach().then().statusCode(201);
		assertTrue(rowExists(forAttachFirst.id()));
		assertTrue(bytesExist(forAttachFirst.storageKey()));
		assertEquals(1, links(forAttachFirst.id()));
		assertEquals(1, countItems(place.part()));
	}
}
