package com.teachdash.homework.api;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import javax.sql.DataSource;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import com.teachdash.answers.support.HeldLock;
import com.teachdash.homework.support.HomeworkReviewApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/**
 * homework R8-S10: a state PUT, a return, a completion and a send racing each other. The test holds the student's
 * assignment row FOR UPDATE in its own transaction, starts the two requests one after the other, waits until each is
 * seen waiting behind that lock (no sleep) and then releases it.
 */
class HomeworkReviewRaceApiTest extends HomeworkReviewApiTest {

	private static final Duration REQUEST_LIMIT = Duration.ofSeconds(30);

	private static final String LOCK_ASSIGNMENT = """
			select 1 from course_assignments where course_id = ? and student_id = ? for update
			""";

	@Autowired
	private DataSource dataSource;

	/** The two responses of a race and the requests that were not seen waiting behind the lock. */
	private record Raced(
			List<Response> responses,
			List<String> notWaiting) {
	}

	private Raced race(
			Setup setup,
			String firstName,
			Callable<Response> first,
			String secondName,
			Callable<Response> second) throws Exception {
		List<String> notWaiting = new ArrayList<>();
		try (HeldLock lock = new HeldLock(dataSource, LOCK_ASSIGNMENT, setup.course(), setup.student())) {
			ExecutorService pool = Executors.newFixedThreadPool(2);
			try {
				Set<Integer> waiting = new HashSet<>();
				Future<Response> firstRequest = pool.submit(first);
				awaitWaiting(lock, waiting, firstName, firstRequest, notWaiting);
				Future<Response> secondRequest = pool.submit(second);
				awaitWaiting(lock, waiting, secondName, secondRequest, notWaiting);
				lock.release();
				return new Raced(List.of(firstRequest.get(REQUEST_LIMIT.toSeconds(), TimeUnit.SECONDS),
						secondRequest.get(REQUEST_LIMIT.toSeconds(), TimeUnit.SECONDS)), notWaiting);
			}
			finally {
				lock.release();
				pool.shutdownNow();
				if (!pool.awaitTermination(REQUEST_LIMIT.toSeconds(), TimeUnit.SECONDS)) {
					throw new AssertionError("a request did not end within " + REQUEST_LIMIT + " after the race");
				}
			}
		}
	}

	/** A request that ends before it is seen waiting is recorded, and checked after the responses. */
	private void awaitWaiting(HeldLock lock, Set<Integer> waiting, String name, Future<Response> request,
			List<String> notWaiting) {
		try {
			lock.awaitNewWaiter(jdbc, waiting, name, request);
		}
		catch (AssertionError e) {
			notWaiting.add(e.getMessage());
		}
	}

	private static String described(String name, Response response) {
		return name + " answered " + response.statusCode() + " " + response.asString();
	}

	private static void assertStatus(String name, Response response, int status) {
		assertEquals(status, response.statusCode(), described(name, response));
	}

	private static void assertConflict(String name, Response response, String code) {
		assertStatus(name, response, 409);
		assertEquals(code, response.jsonPath().getString("code"), described(name, response));
	}

	@Test
	@DisplayName("[homework/R8-S10] A state PUT, a return, a completion and a send racing each other end in one order and never give a 500")
	void racingWritesEndInOneOrder() throws Exception {
		// given teacher A with "Anna Smith" assigned to a course and Anna logged in
		Setup setup = englishSetup();
		TestClient teacher = loggedInAs("a@example.com");
		TestClient anna = loggedInAs("anna@example.com");
		String course = setup.course().toString();
		UUID student = setup.student();
		// and on review homework of hers: two fresh first ones holding "One" and "Two" both done
		UUID twoA = item(setup, "Two A");
		UUID firstA = homeworkWithStates(setup, "on review", List.of(item(setup, "One A"), twoA), "done", "done");
		UUID twoB = item(setup, "Two B");
		UUID firstB = homeworkWithStates(setup, "on review", List.of(item(setup, "One B"), twoB), "done", "done");
		// and the second holding "Three" done, and two fresh third ones holding "Four" todo
		UUID second = homeworkWithItem(setup, "on review", "done");
		UUID thirdA = homeworkWithItem(setup, "on review", "todo");
		UUID thirdB = homeworkWithItem(setup, "on review", "todo");

		// when a PUT of the state todo for "Two" and a complete of the first homework are issued together, the PUT released first
		Raced putFirst = race(setup,
				"the PUT", () -> putState(teacher, statePath(course, student, firstA, twoA), "{\"state\": \"todo\"}"),
				"the complete", () -> teacher.post(completePath(course, student, firstA), VALID_COMMENT));
		// and the same with the complete released first on a fresh first homework
		Raced completeFirst = race(setup,
				"the complete", () -> teacher.post(completePath(course, student, firstB), VALID_COMMENT),
				"the PUT", () -> putState(teacher, statePath(course, student, firstB, twoB), "{\"state\": \"todo\"}"));
		// and two complete of the second homework are issued together
		Raced twoCompletes = race(setup,
				"the first complete", () -> teacher.post(completePath(course, student, second), VALID_COMMENT),
				"the second complete", () -> teacher.post(completePath(course, student, second), VALID_COMMENT));
		// and a return and Anna's send of the third homework, the return first and then, on a fresh one, the send first
		Raced returnFirst = race(setup,
				"the return", () -> teacher.post(returnPath(course, student, thirdA), VALID_COMMENT),
				"the send", () -> sendHomework(anna, thirdA));
		Raced sendFirst = race(setup,
				"the send", () -> sendHomework(anna, thirdB),
				"the return", () -> teacher.post(returnPath(course, student, thirdB), VALID_COMMENT));

		// then with the PUT first it is 204 and the complete is 409 HOMEWORK_ITEMS_OPEN with "Two" todo
		assertAll(
				() -> assertStatus("the PUT", putFirst.responses().get(0), 204),
				() -> assertConflict("the complete", putFirst.responses().get(1), "HOMEWORK_ITEMS_OPEN"),
				() -> assertEquals("todo", readHomeworkItems(firstA).get(1).state()),
				// and with the complete first it is 204 and the PUT is 409 HOMEWORK_NOT_ON_REVIEW with "Two" done
				() -> assertStatus("the complete", completeFirst.responses().get(0), 204),
				() -> assertConflict("the PUT", completeFirst.responses().get(1), "HOMEWORK_NOT_ON_REVIEW"),
				() -> assertEquals("done", readHomeworkItems(firstB).get(1).state()),
				// and of the two complete one is 204 and the other 409 HOMEWORK_NOT_ON_REVIEW
				() -> assertStatus("the first complete", twoCompletes.responses().get(0), 204),
				() -> assertConflict("the second complete", twoCompletes.responses().get(1), "HOMEWORK_NOT_ON_REVIEW"),
				// and with the return first the return and the send are 204 and the status is on review
				() -> assertStatus("the return", returnFirst.responses().get(0), 204),
				() -> assertStatus("the send", returnFirst.responses().get(1), 204),
				() -> assertEquals("on review", readHomework(thirdA).status()),
				// and with the send first the send is 409 HOMEWORK_NOT_SENDABLE, the return is 204 and the status is returned
				() -> assertConflict("the send", sendFirst.responses().get(0), "HOMEWORK_NOT_SENDABLE"),
				() -> assertStatus("the return", sendFirst.responses().get(1), 204),
				() -> assertEquals("returned", readHomework(thirdB).status()),
				// and every request was seen queued behind the lock, so each order was really held
				() -> assertTrue(putFirst.notWaiting().isEmpty(), putFirst.notWaiting().toString()),
				() -> assertTrue(completeFirst.notWaiting().isEmpty(), completeFirst.notWaiting().toString()),
				() -> assertTrue(twoCompletes.notWaiting().isEmpty(), twoCompletes.notWaiting().toString()),
				() -> assertTrue(returnFirst.notWaiting().isEmpty(), returnFirst.notWaiting().toString()),
				() -> assertTrue(sendFirst.notWaiting().isEmpty(), sendFirst.notWaiting().toString()));
	}
}
