package com.teachdash.enrolment.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.support.SmtpModeTest;
import com.teachdash.jobs.support.JobRows;
import com.teachdash.mail.domain.MailMessage;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** student-enrolment R12-S10 to R12-S16 and R12-S18: the teacher's reset link in smtp mode. */
class TeacherResetLinkSmtpModeTest extends SmtpModeTest {

	private UUID teacherId;

	private TestClient teacher() {
		teacherId = createTeacher("a@example.com", "teacher-pass-1");
		return loggedInAs("a@example.com");
	}

	private UUID ownStudent(String email, String password, String nativeLanguage) {
		UUID student = createStudent(email, password, nativeLanguage);
		assignStudent(teacherId, student);
		return student;
	}

	private static String resetLink(Object student) {
		return "/api/teacher/students/" + student + "/reset-link";
	}

	private static String quotedAddress(String name) {
		return "\"" + name + "." + UUID.randomUUID().toString().substring(0, 8) + "\"@example.com";
	}

	private Response useLink(String token, String password) {
		return newClient().post("/api/password-links", Map.of("token", token, "password", password));
	}

	@Test
	@DisplayName("[student-enrolment/R12-S10] In smtp mode the reset link is mailed and not returned")
	void theResetLinkIsMailedAndNotReturned() {
		// given smtp mode, a student with the password "old-password-1", assigned to teacher A, and logged in on
		// another client
		TestClient teacher = teacher();
		String email = address("student.r12s10");
		UUID student = ownStudent(email, "old-password-1", "en");
		TestClient earlierSession = loggedInAs(email);

		// when teacher A requests a reset link for the student, the worker runs due jobs, and the mailed link is used
		var response = teacher.post(resetLink(student));
		List<JobRows.Row> queued = jobsFor(email);
		worker.runDue();
		String link = linkOfMail(email, 0);
		var password = setPassword(link, "new-password-1");
		var oldLogin = newClient().login(email, "old-password-1");
		var earlier = earlierSession.get("/api/me");
		var newLogin = newClient().login(email, "new-password-1");

		// then the response is 202 with exactly the property mailedTo (the address as stored)
		response.then().statusCode(202);
		assertProperties(response, "mailedTo");
		response.then().body("mailedTo", equalTo(email));
		// and one reset-password mail goes to that address with an English text and a link that starts with the base URL
		assertEquals(1, queued.size());
		assertEquals("reset-password", queued.get(0).payload().path("template").asString());
		assertEquals(1, sender.sentTo(email).size());
		MailMessage mail = sender.sentTo(email).get(0);
		assertFalse(hasCyrillic(mail.subject() + mail.body()));
		assertTrue(link.startsWith(SET_PASSWORD_PREFIX), link);
		// and the link response is 200
		password.then().statusCode(200);
		// and logging in with "old-password-1" returns 401 and the student's earlier session gets 401
		oldLogin.then().statusCode(401);
		earlier.then().statusCode(401);
		// and the student logs in with "new-password-1"
		newLogin.then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R12-S11] A Russian-speaking student gets the Russian reset text")
	void aRussianSpeakingStudentGetsTheRussianResetText() {
		// given smtp mode and two students assigned to teacher A, with the native languages "ru" and "en"
		TestClient teacher = teacher();
		String russian = address("anna.r12s11");
		String english = address("bea.r12s11");
		UUID ru = ownStudent(russian, "student-pass-1", "ru");
		UUID en = ownStudent(english, "student-pass-1", "en");

		// when teacher A requests a reset link for each and the worker runs due jobs
		var first = teacher.post(resetLink(ru));
		var second = teacher.post(resetLink(en));
		worker.runDue();

		// then both responses are 202 with mailedTo
		first.then().statusCode(202);
		assertProperties(first, "mailedTo");
		second.then().statusCode(202);
		assertProperties(second, "mailedTo");
		// and the first mail's subject and body are in Russian and carry a link
		assertEquals(1, sender.sentTo(russian).size());
		MailMessage ruMail = sender.sentTo(russian).get(0);
		assertTrue(hasCyrillic(ruMail.subject()), ruMail.subject());
		assertTrue(hasCyrillic(ruMail.body()), ruMail.body());
		assertTrue(linkIn(ruMail).startsWith(SET_PASSWORD_PREFIX), ruMail.body());
		// and the second mail is in English
		assertEquals(1, sender.sentTo(english).size());
		MailMessage enMail = sender.sentTo(english).get(0);
		assertFalse(hasCyrillic(enMail.subject() + enMail.body()));
	}

	@Test
	@DisplayName("[student-enrolment/R12-S12] In smtp mode a teacher voids only their own older link")
	void aTeacherVoidsOnlyTheirOwnOlderLink() {
		// given smtp mode, a student with a password, assigned to teacher A, with an unused reset link issued by an admin
		TestClient teacher = teacher();
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		String email = address("student.r12s12");
		UUID student = ownStudent(email, "old-password-1", "en");
		String adminToken = createToken(student, "RESET_PASSWORD", false, adminId);

		// when teacher A requests a reset link twice, the worker runs due jobs, the first mailed link is used to set
		// the password "first-password-1", the admin's link to set "admin-password-1", and the second mailed link
		// to set "new-password-1"
		var first = teacher.post(resetLink(student));
		testClock().advance(Duration.ofSeconds(1));
		var second = teacher.post(resetLink(student));
		worker.runDue();
		var firstLink = setPassword(linkOfMail(email, 0), "first-password-1");
		var adminLink = useLink(adminToken, "admin-password-1");
		var secondLink = setPassword(linkOfMail(email, 1), "new-password-1");
		var login = newClient().login(email, "admin-password-1");

		// then both requests return 202
		first.then().statusCode(202);
		second.then().statusCode(202);
		// and two mails are sent
		assertEquals(2, sender.sentTo(email).size());
		// and the first link response is 410 with code LINK_INVALID
		firstLink.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		// and the admin's link response is 200
		adminLink.then().statusCode(200);
		// and the second link response is 410 with code LINK_INVALID
		secondLink.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		// and the student logs in with "admin-password-1"
		login.then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R12-S13] A throttled address keeps its older link")
	void aThrottledAddressKeepsItsOlderLink() {
		// given smtp mode, a student assigned to teacher A, with an unused reset link issued by teacher A, whose
		// address has already used its 5 mails of the hour
		TestClient teacher = teacher();
		String email = address("student.r12s13");
		UUID student = ownStudent(email, "old-password-1", "en");
		String older = createToken(student, "RESET_PASSWORD", false, teacherId);
		useUpTheThrottle(email);
		worker.runDue();
		int sentBefore = sender.sentTo(email).size();

		// when teacher A requests a reset link for the student
		var response = teacher.post(resetLink(student));
		worker.runDue();

		// then the response is 429 with code RATE_LIMITED and a Retry-After header
		assertRateLimitedWithRetryAfter(response);
		// and no new link is stored
		assertEquals(1, tokenCount(student));
		// and no mail is sent
		assertEquals(5, jobsFor(email).size());
		assertEquals(sentBefore, sender.sentTo(email).size());
		// and the older link still sets the password
		useLink(older, "older-password-1").then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R12-S14] An address the mail queue cannot take stores nothing")
	void anAddressTheMailQueueCannotTakeStoresNothing() {
		// given smtp mode, a student assigned to teacher A with an email the queue refuses, with an unused reset
		// link issued by teacher A
		TestClient teacher = teacher();
		String email = quotedAddress("e,f");
		UUID student = ownStudent(email, "old-password-1", "en");
		String older = createToken(student, "RESET_PASSWORD", false, teacherId);

		// when teacher A requests a reset link for the student
		var response = teacher.post(resetLink(student));
		worker.runDue();

		// then the response is 422 with code EMAIL_NOT_DELIVERABLE
		response.then().statusCode(422).body("code", equalTo("EMAIL_NOT_DELIVERABLE"));
		// and no new link is stored
		assertEquals(1, tokenCount(student));
		// and no mail.send job exists
		assertTrue(mailJobs().isEmpty());
		// and the older link still sets the password
		useLink(older, "older-password-1").then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R12-S15] In smtp mode another teacher's student and ids that are not own students are not found")
	void anotherTeachersStudentAndForeignIdsAreNotFound() {
		// given smtp mode, a logged-in teacher A, a student assigned to teacher B with an unused set-password link
		// issued by teacher B, a student with no teacher and an id with no account
		TestClient teacher = teacher();
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID ofB = createUser("STUDENT", "Nina", address("nina.r12s15"), null, true);
		assignStudent(teacherB, ofB);
		String tokenB = createToken(ofB, "SET_PASSWORD", false, teacherB);
		UUID free = createUser("STUDENT", "Bea", address("bea.r12s15"), null, true);
		String tokenFree = createToken(free, "SET_PASSWORD", false, adminId);

		// when teacher A requests a reset link for each of the three ids and the id "not-a-uuid", and the worker runs
		var foreign = teacher.post(resetLink(ofB));
		var noTeacher = teacher.post(resetLink(free));
		var unknown = teacher.post(resetLink(UUID.randomUUID()));
		var malformed = teacher.post(resetLink("not-a-uuid"));
		worker.runDue();

		// then all four responses are 404 with code NOT_FOUND
		List.of(foreign, noTeacher, unknown, malformed)
				.forEach(response -> response.then().statusCode(404).body("code", equalTo("NOT_FOUND")));
		// and the existing links still set the password and no other link is stored
		assertEquals(1, tokenCount(ofB));
		assertEquals(1, tokenCount(free));
		useLink(tokenB, "new-password-1").then().statusCode(200);
		useLink(tokenFree, "new-password-2").then().statusCode(200);
		// and no mail is sent
		assertTrue(mailJobs().isEmpty());
		assertEquals(0, sender.calls());
	}

	@Test
	@DisplayName("[student-enrolment/R12-S16] Admins and students cannot issue through the teacher endpoint in smtp mode")
	void adminsAndStudentsCannotIssueThroughTheTeacherEndpoint() {
		// given smtp mode, a student assigned to teacher A, a logged-in student and a logged-in admin
		teacher();
		String email = address("student.r12s16");
		UUID student = ownStudent(email, "student-pass-1", "en");
		String otherEmail = address("other.r12s16");
		createStudent(otherEmail, "student-pass-2");
		TestClient loggedInStudent = loggedInAs(otherEmail);
		TestClient admin = loggedInAdmin();

		// when the logged-in student and the admin each request a reset link for that student through the teacher
		// endpoint and the worker runs due jobs
		var byStudent = loggedInStudent.post(resetLink(student));
		var byAdmin = admin.post(resetLink(student));
		worker.runDue();

		// then both responses are 403
		byStudent.then().statusCode(403);
		byAdmin.then().statusCode(403);
		// and no link is stored
		assertEquals(0, tokenCount(student));
		// and no mail is sent
		assertTrue(mailJobs().isEmpty());
		assertEquals(0, sender.calls());
	}

	@Test
	@DisplayName("[student-enrolment/R12-S18] A deactivated teacher cannot issue a reset link in smtp mode")
	void aDeactivatedTeacherCannotIssueAResetLink() {
		// given smtp mode, a student assigned to a teacher with a session who is then deactivated, with an unused
		// reset link issued by that teacher
		TestClient teacher = teacher();
		String email = address("student.r12s18");
		UUID student = ownStudent(email, "old-password-1", "en");
		String older = createToken(student, "RESET_PASSWORD", false, teacherId);
		jdbc.sql("update users set active = false where id = :id").param("id", teacherId).update();

		// when the teacher requests a reset link for the student and the worker runs due jobs
		var response = teacher.post(resetLink(student));
		worker.runDue();

		// then the response is 401 with code UNAUTHENTICATED
		response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		// and no new link is stored
		assertEquals(1, tokenCount(student));
		// and no mail is sent
		assertTrue(mailJobs().isEmpty());
		assertEquals(0, sender.calls());
		// and the older link still sets the password
		useLink(older, "older-password-1").then().statusCode(200);
	}
}
