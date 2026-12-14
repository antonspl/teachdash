package com.teachdash.homework.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.homework.support.HomeworkReviewApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** homework R7 and R8: the scoping of the teacher and the roles for the read, the state PUT, return and complete. */
class HomeworkReviewAccessApiTest extends HomeworkReviewApiTest {

	private static final String SECRET_TITLE = "Secret item title";
	private static final String SECRET_ANSWER = "secret answer";
	private static final String SECRET_COMMENT = "Secret comment";

	/** A place of a request: the item is null for the requests that name no item. */
	private record Place(
			Object course,
			Object student,
			Object homework,
			Object item) {
	}

	private record Fixture(
			Place annaB1,
			Place annaB2,
			Place veraB2,
			Place borisHomework,
			UUID anna,
			UUID vera,
			UUID boris) {
	}

	private UUID answeredSecretItem(UUID teacher, UUID course, UUID student, int lessonPosition) {
		UUID lesson = createLesson(teacher, course, "Lesson " + lessonPosition, lessonPosition);
		createAccess(course, student, lesson);
		UUID item = createGapFillItem(teacher, createPart(teacher, lesson, "Hello", 1), SECRET_TITLE, 1, 1, gap("cat"));
		createAnswer(student, item, "wrong", "[\"" + SECRET_ANSWER + "\"]");
		setComment(student, item, SECRET_COMMENT, Instant.now(clock));
		return item;
	}

	private Place onReview(UUID teacher, UUID course, UUID student, int lessonPosition) {
		UUID item = answeredSecretItem(teacher, course, student, lessonPosition);
		UUID homework = homeworkOf(teacher, course, student, "on review", item);
		return new Place(course, student, homework, item);
	}

	/** Teacher A with Anna (both courses) and "Вера" (English B2 only), and teacher B with "Борис". */
	private Fixture twoTeachers() {
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID b1 = createCourse(teacherA, "English B1", "en", "en");
		UUID b2 = createCourse(teacherA, "English B2", "en", "en");
		UUID anna = assignedStudent(teacherA, b1, "Anna Smith", "anna@example.com");
		assignCourse(b2, anna);
		UUID vera = assignedStudent(teacherA, b2, "Вера", "vera@example.com");
		Place annaB1 = onReview(teacherA, b1, anna, 1);
		Place annaB2 = onReview(teacherA, b2, anna, 1);
		Place veraB2 = onReview(teacherA, b2, vera, 2);
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID courseB = createCourse(teacherB, "Грамматика", "ru", null);
		UUID boris = assignedStudent(teacherB, courseB, "Борис", "boris@example.com");
		Place borisHomework = onReview(teacherB, courseB, boris, 1);
		return new Fixture(annaB1, annaB2, veraB2, borisHomework, anna, vera, boris);
	}

	/** The places where the course, the student or the homework is not teacher A's or not matching. */
	private List<Place> homeworkPlaces(Fixture f) {
		UUID b1 = (UUID) f.annaB1().course();
		Place annaB1 = f.annaB1();
		Place annaB2 = f.annaB2();
		Place boris = f.borisHomework();
		List<Place> places = new ArrayList<>(List.of(
				boris,
				new Place(b1, f.boris(), boris.homework(), boris.item()),
				new Place(b1, f.vera(), annaB1.homework(), annaB1.item()),
				new Place(annaB2.course(), f.vera(), annaB2.homework(), annaB2.item()),
				new Place(b1, f.anna(), annaB2.homework(), annaB2.item()),
				new Place(annaB2.course(), f.anna(), annaB1.homework(), annaB1.item()),
				new Place(b1, f.anna(), boris.homework(), boris.item())));
		for (Object id : List.of(UUID.randomUUID(), "abc", "123")) {
			places.add(new Place(id, f.anna(), annaB1.homework(), annaB1.item()));
			places.add(new Place(b1, id, annaB1.homework(), annaB1.item()));
			places.add(new Place(b1, f.anna(), id, annaB1.item()));
		}
		return places;
	}

	/** The places with Anna's own homework and an item that is not in it. */
	private List<Place> itemPlaces(Fixture f) {
		Place own = f.annaB1();
		List<Place> places = new ArrayList<>(List.of(
				new Place(own.course(), own.student(), own.homework(), f.borisHomework().item()),
				new Place(own.course(), own.student(), own.homework(), f.annaB2().item())));
		for (Object id : List.of(UUID.randomUUID(), "abc", "123")) {
			places.add(new Place(own.course(), own.student(), own.homework(), id));
		}
		return places;
	}

	private static void assertAllNotFound(List<Response> responses) {
		for (Response response : responses) {
			assertPlainError(response, 404, "NOT_FOUND");
			response.then()
					.body(not(containsString(SECRET_TITLE)))
					.body(not(containsString(SECRET_ANSWER)))
					.body(not(containsString(SECRET_COMMENT)));
		}
		JsonNode first = bodyOf(responses.get(0));
		for (Response response : responses) {
			assertEquals(first, bodyOf(response));
		}
	}

	@Test
	@DisplayName("[homework/R7-S5] Another teacher's course, student, homework and item and malformed ids are one identical 404 on the read and the state PUT")
	void foreignAndMalformedIdsAreOneIdentical404OnTheReadAndTheStatePut() {
		// given teacher A with Anna and "Вера", two courses and on review homework with answered items, and teacher B with "Борис" and a homework
		Fixture f = twoTeachers();
		TestClient a = loggedInAs("a@example.com");
		TestClient b = loggedInAs("b@example.com");
		testClock().advance(Duration.ofHours(1));
		Rows before = rows();

		// when teacher A sends GET of the homework and PUT of the state at every place that must not be found
		List<Response> responses = new ArrayList<>();
		for (Place place : homeworkPlaces(f)) {
			responses.add(sendReq(a, getReq(place.course(), place.student(), place.homework())));
			responses.add(sendReq(a, stateReq(place.course(), place.student(), place.homework(), place.item())));
		}
		for (Place place : itemPlaces(f)) {
			responses.add(sendReq(a, stateReq(place.course(), place.student(), place.homework(), place.item())));
		}
		// and teacher B sends the same for A's course, student and homework
		Place own = f.annaB1();
		responses.add(sendReq(b, getReq(own.course(), own.student(), own.homework())));
		responses.add(sendReq(b, stateReq(own.course(), own.student(), own.homework(), own.item())));

		// then every response is 404 NOT_FOUND with no errors property, equal bodies and none of the stored text
		assertAllNotFound(responses);
		// and no row has changed
		assertEquals(before, rows());
	}

	@Test
	@DisplayName("[homework/R7-S6] A student and an admin get 403, a deactivated teacher and a visitor get 401 on the read and the state PUT")
	void rolesAreRefusedOnTheReadAndTheStatePut() {
		// given teacher A with a student and an on review homework holding an answered item
		Fixture f = twoTeachers();
		Place place = f.annaB1();
		// and another student, an admin, a visitor and teacher B logged in and then deactivated
		TestClient student = loggedInAs("anna@example.com");
		TestClient otherStudent = loggedInAs("vera@example.com");
		TestClient admin = loggedInAdmin();
		TestClient visitor = newClient();
		TestClient teacherB = loggedInAs("b@example.com");
		deactivate(admin, "b@example.com");
		testClock().advance(Duration.ofHours(1));
		Rows before = rows();
		List<Req> requests = List.of(
				getReq(place.course(), place.student(), place.homework()),
				stateReq(place.course(), place.student(), place.homework(), place.item()),
				getReq(place.course(), place.student(), UUID.randomUUID()),
				stateReq(place.course(), place.student(), UUID.randomUUID(), place.item()));

		// when the students and the admin, then the visitor and teacher B, send each request
		List<Response> forbidden = new ArrayList<>();
		for (TestClient client : List.of(student, otherStudent, admin)) {
			requests.forEach(request -> forbidden.add(sendReq(client, request)));
		}
		List<Response> unauthenticated = new ArrayList<>();
		for (TestClient client : List.of(visitor, teacherB)) {
			requests.forEach(request -> unauthenticated.add(sendReq(client, request)));
		}

		// then the students and the admin get 403 and the visitor and teacher B get 401, with no stored text
		for (Response response : forbidden) {
			assertPlainError(response, 403, "FORBIDDEN");
			assertNoSecrets(response);
		}
		for (Response response : unauthenticated) {
			assertPlainError(response, 401, "UNAUTHENTICATED");
			assertNoSecrets(response);
		}
		// and no row has changed
		assertEquals(before, rows());
	}

	@Test
	@DisplayName("[homework/R8-S7] Another teacher's course, student and homework and malformed ids are one identical 404 for return and complete")
	void foreignAndMalformedIdsAreOneIdentical404ForReturnAndComplete() {
		// given teacher A with Anna and "Вера", two courses and on review homework, and teacher B with "Борис" and a homework
		Fixture f = twoTeachers();
		TestClient a = loggedInAs("a@example.com");
		TestClient b = loggedInAs("b@example.com");
		testClock().advance(Duration.ofHours(1));
		Rows before = rows();

		// when teacher A sends return and complete with valid bodies at every place that must not be found
		List<Response> responses = new ArrayList<>();
		for (Place place : homeworkPlaces(f)) {
			responses.add(sendReq(a, returnReq(place.course(), place.student(), place.homework(), VALID_COMMENT)));
			responses.add(sendReq(a, completeReq(place.course(), place.student(), place.homework(), VALID_COMMENT)));
		}
		// and an invalid body for B's homework through B's path and through A's path
		for (Place foreign : List.of(f.borisHomework(),
				new Place(f.annaB1().course(), f.anna(), f.borisHomework().homework(), null))) {
			responses.add(sendReq(a, returnReq(foreign.course(), foreign.student(), foreign.homework(),
					"{\"comment\": \"\"}")));
			responses.add(sendReq(a, completeReq(foreign.course(), foreign.student(), foreign.homework(),
					"{\"comment\": \"\"}")));
		}
		// and teacher B sends the same for A's course, student and homework
		Place own = f.annaB1();
		responses.add(sendReq(b, returnReq(own.course(), own.student(), own.homework(), VALID_COMMENT)));
		responses.add(sendReq(b, completeReq(own.course(), own.student(), own.homework(), VALID_COMMENT)));

		// then every response is 404 NOT_FOUND with no errors property, equal bodies and none of the stored text
		assertAllNotFound(responses);
		// and no row has changed
		assertEquals(before, rows());
	}

	@Test
	@DisplayName("[homework/R8-S8] A student and an admin get 403, a deactivated teacher and a visitor get 401 for return and complete")
	void rolesAreRefusedForReturnAndComplete() {
		// given teacher A with a student and an on review homework
		Fixture f = twoTeachers();
		Place place = f.annaB1();
		// and another student, an admin, a visitor and teacher B logged in and then deactivated
		TestClient student = loggedInAs("anna@example.com");
		TestClient otherStudent = loggedInAs("vera@example.com");
		TestClient admin = loggedInAdmin();
		TestClient visitor = newClient();
		TestClient teacherB = loggedInAs("b@example.com");
		deactivate(admin, "b@example.com");
		testClock().advance(Duration.ofHours(1));
		Rows before = rows();
		List<Req> requests = List.of(
				returnReq(place.course(), place.student(), place.homework(), VALID_COMMENT),
				completeReq(place.course(), place.student(), place.homework(), VALID_COMMENT),
				returnReq(place.course(), place.student(), UUID.randomUUID(), VALID_COMMENT),
				completeReq(place.course(), place.student(), UUID.randomUUID(), VALID_COMMENT));

		// when the students and the admin, then the visitor and teacher B, send each request
		List<Response> forbidden = new ArrayList<>();
		for (TestClient client : List.of(student, otherStudent, admin)) {
			requests.forEach(request -> forbidden.add(sendReq(client, request)));
		}
		List<Response> unauthenticated = new ArrayList<>();
		for (TestClient client : List.of(visitor, teacherB)) {
			requests.forEach(request -> unauthenticated.add(sendReq(client, request)));
		}

		// then the students and the admin get 403 and the visitor and teacher B get 401, with no title or comment
		for (Response response : forbidden) {
			assertPlainError(response, 403, "FORBIDDEN");
			assertNoSecrets(response);
		}
		for (Response response : unauthenticated) {
			assertPlainError(response, 401, "UNAUTHENTICATED");
			assertNoSecrets(response);
		}
		// and no row has changed
		assertEquals(before, rows());
	}

	private static void assertNoSecrets(Response response) {
		response.then()
				.body(not(containsString(SECRET_TITLE)))
				.body(not(containsString(SECRET_ANSWER)))
				.body(not(containsString(SECRET_COMMENT)))
				.body(not(containsString("Fine")));
	}
}
