package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.sharelinks.support.ShareLinksApiTest;
import com.teachdash.support.TestClient;

/** R1. */
class CourseShareLinkTest extends ShareLinksApiTest {

	private static void assertNoLink(Response response) {
		response.then().statusCode(200)
				.body("active", equalTo(false))
				.body("createdAt", nullValue())
				.body("link", nullValue());
	}

	private static void assertNewLink(Response response) {
		response.then().statusCode(200)
				.body("active", equalTo(true))
				.body("createdAt", notNullValue())
				.body("link", startsWith(APP_BASE_URL + "/share#token="));
		assertEquals(43, tokenOf(response).length());
	}

	private static void assertActiveRead(Response read, Response create) {
		read.then().statusCode(200)
				.body("active", equalTo(true))
				.body("createdAt", equalTo(create.path("createdAt")))
				.body("link", nullValue());
	}

	private static void assertNotFoundBody(Response response) {
		response.then().statusCode(404)
				.body("code", equalTo("NOT_FOUND"))
				.body("$", not(hasKey("errors")))
				.body(not(containsString("Грамматика")));
	}

	@Test
	@DisplayName("[content-sharing/R1-S1] A teacher creates and reads the link of a course, in en and ru")
	void teacherCreatesAndReadsTheLinkOfACourse() {
		// given a logged-in teacher A with the course "English B1" (instruction "en", target "en") and the course "Литература 9 класс" (instruction "ru", no target)
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID russian = createCourse(teacherA, "Литература 9 класс", "ru", null);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the link of "English B1", creates it, reads it again, and creates and reads the link of "Литература 9 класс"
		var firstRead = teacher.get(courseUrl(english));
		var englishCreate = teacher.post(courseUrl(english));
		var englishRead = teacher.get(courseUrl(english));
		var russianCreate = teacher.post(courseUrl(russian));
		var russianRead = teacher.get(courseUrl(russian));

		// then the first read is 200 with active false, createdAt null and link null
		assertNoLink(firstRead);
		// and each create is 200 with active true, a createdAt and a link with a 43-character token
		assertNewLink(englishCreate);
		assertNewLink(russianCreate);
		// and the two tokens differ
		assertNotEquals(tokenOf(englishCreate), tokenOf(russianCreate));
		// and each later read is 200 with active true, the same createdAt and link null
		assertActiveRead(englishRead, englishCreate);
		assertActiveRead(russianRead, russianCreate);
	}

	@Test
	@DisplayName("[content-sharing/R1-S2] Regenerating gives a new link and revokes the old one at once")
	void regeneratingGivesANewLinkAndRevokesTheOldOne() {
		// given a logged-in teacher A with the course "Литература 9 класс" and its link L1
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID course = createCourse(teacherA, "Литература 9 класс", "ru", null);
		String tokenOne = insertCourseLink(teacherA, course);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A creates the link again (L2), and the lookup by token is run for the tokens of L1 and L2
		var create = teacher.post(courseUrl(course));
		var lookupOne = lookup(tokenOne);
		var lookupTwo = lookup(tokenOf(create));

		// then the create is 200 with a link different from L1
		create.then().statusCode(200).body("link", not(equalTo(urlOf(tokenOne))));
		// and the lookup of L1's token finds nothing
		assertEquals(java.util.Optional.empty(), lookupOne);
		// and the lookup of L2's token finds the course
		assertEquals(course, lookupTwo.orElseThrow().courseId());
		// and the course has exactly one link
		assertEquals(1, courseLinkRows(course));
	}

	@Test
	@DisplayName("[content-sharing/R1-S3] Disabling removes the link, and disabling twice is still 204")
	void disablingRemovesTheLink() {
		// given a logged-in teacher A with the course "English B1" and its link L1, and the course "Maths" with no link
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		String tokenOne = insertCourseLink(teacherA, english);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A disables the link of "English B1", disables it again, disables the link of "Maths", and reads the link of "English B1"
		var first = teacher.delete(courseUrl(english));
		var second = teacher.delete(courseUrl(english));
		var mathsDisable = teacher.delete(courseUrl(maths));
		var read = teacher.get(courseUrl(english));

		// then the three disables are 204
		for (Response response : List.of(first, second, mathsDisable)) {
			response.then().statusCode(204);
		}
		// and the read is 200 with active false, createdAt null and link null
		assertNoLink(read);
		// and the lookup of L1's token finds nothing
		assertNotFound(tokenOne);
		// and no row of the course remains
		assertEquals(0, courseLinkRows(english));
	}

	@Test
	@DisplayName("[content-sharing/R1-S4] Another teacher's, unknown and malformed course ids are not found")
	void anotherTeachersUnknownAndMalformedCourseIdsAreNotFound() {
		// given teacher A logged in with the course "English B1", and teacher B's course "Грамматика" with a link
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		createCourse(teacherA, "English B1", "en", "en");
		UUID foreign = createCourse(teacherB, "Грамматика", "ru", null);
		String foreignToken = insertCourseLink(teacherB, foreign);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads, creates and disables the link of "Грамматика", of an unknown course id and of the course id "not-a-uuid"
		List<Response> responses = new java.util.ArrayList<>();
		for (Object id : List.of(foreign, UUID.randomUUID(), "not-a-uuid")) {
			responses.add(teacher.get(courseUrl(id)));
			responses.add(teacher.post(courseUrl(id)));
			responses.add(teacher.delete(courseUrl(id)));
		}

		// then all nine responses are 404 NOT_FOUND with no errors property, none containing "Грамматика"
		assertEquals(9, responses.size());
		responses.forEach(CourseShareLinkTest::assertNotFoundBody);
		// and no link is created for any course of teacher A
		assertEquals(0, teacherLinkRows(teacherA));
		// and teacher B's link is unchanged and still found by its token
		assertFoundCourse(foreignToken, foreign, teacherB);
		assertEquals(1, courseLinkRows(foreign));
	}

	@Test
	@DisplayName("[content-sharing/R1-S5] Only active teachers manage the link, and a missing CSRF token is rejected")
	void onlyActiveTeachersManageTheLink() {
		// given a course of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		TestClient admin = loggedInAdmin();
		createStudent("student@example.com", "student-pass-1");
		TestClient student = loggedInAs("student@example.com");
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where email = 'a@example.com'").update();
		TestClient anonymous = newClient();
		createTeacher("b@example.com", "teacher-pass-1");
		TestClient withoutCsrf = loggedInAs("b@example.com").withoutCsrfHeader();

		// when the admin, the student, teacher A and the client each read, create and disable the link of the course, and teacher B creates and disables it without a CSRF token
		List<Response> forbidden = List.of(
				admin.get(courseUrl(course)), admin.post(courseUrl(course)), admin.delete(courseUrl(course)),
				student.get(courseUrl(course)), student.post(courseUrl(course)), student.delete(courseUrl(course)));
		List<Response> unauthenticated = List.of(
				deactivated.get(courseUrl(course)), deactivated.post(courseUrl(course)),
				deactivated.delete(courseUrl(course)),
				anonymous.get(courseUrl(course)), anonymous.post(courseUrl(course)),
				anonymous.delete(courseUrl(course)));
		List<Response> csrf = List.of(withoutCsrf.post(courseUrl(course)), withoutCsrf.delete(courseUrl(course)));

		// then the admin's and the student's responses are 403 FORBIDDEN
		for (Response response : forbidden) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and the deactivated teacher's and the client's responses are 401 UNAUTHENTICATED
		for (Response response : unauthenticated) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and teacher B's create and disable are 403 CSRF_INVALID
		for (Response response : csrf) {
			response.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		}
		// and no link exists for the course
		assertEquals(0, courseLinkRows(course));
	}

	@Test
	@DisplayName("[content-sharing/R1-S6] Checks run in a fixed order")
	void checksRunInAFixedOrder() {
		// given a logged-in admin, a logged-in teacher A who is then deactivated, and a logged-in teacher B
		TestClient admin = loggedInAdmin();
		createTeacher("a@example.com", "teacher-pass-1");
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where email = 'a@example.com'").update();
		createTeacher("b@example.com", "teacher-pass-1");
		TestClient teacherB = loggedInAs("b@example.com");

		// when the admin and teacher A each create the link of the course "not-a-uuid", and teacher B reads and creates it
		var adminResponse = admin.post(courseUrl("not-a-uuid"));
		var deactivatedResponse = deactivated.post(courseUrl("not-a-uuid"));
		var read = teacherB.get(courseUrl("not-a-uuid"));
		var create = teacherB.post(courseUrl("not-a-uuid"));

		// then the admin's response is 403 FORBIDDEN and teacher A's is 401 UNAUTHENTICATED
		adminResponse.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		deactivatedResponse.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		// and teacher B's two responses are 404 NOT_FOUND
		read.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
		create.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
	}
}
