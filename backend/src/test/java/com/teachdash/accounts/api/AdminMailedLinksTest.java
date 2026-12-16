package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.emptyOrNullString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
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

/** R16 (S1-S11, S13, S14): the three admin endpoints mail the link in smtp mode. */
class AdminMailedLinksTest extends SmtpModeTest {

	private static final String TEACHER_PASSWORD = "teacher-password-1";

	private UUID createDeactivatedTeacher(String email, String password) {
		return createUser("TEACHER", "Teacher", email, password, false);
	}

	@Test
	@DisplayName("[accounts/R16-S1] Creating a teacher mails a set-password link and returns no link")
	void creatingATeacherMailsALink() {
		// given smtp mode, a logged-in admin and a new address
		TestClient admin = loggedInAdmin();
		String email = address("anna.r16s1");

		// when the admin creates a teacher, the worker runs due jobs, and the mailed link is used to set the password
		var created = admin.post("/api/admin/teachers", teacherBody(email, "en"));
		List<JobRows.Row> queued = jobsFor(email);
		worker.runDue();
		String link = linkOfMail(email, 0);
		var password = setPassword(link, "new-password-1");

		// then the response is 201 with exactly the properties id and mailedTo
		created.then().statusCode(201);
		assertProperties(created, "id", "mailedTo");
		created.then().body("mailedTo", equalTo(email));
		// and one mail goes to that address with an English text and a link that starts with the base URL
		assertEquals(1, queued.size());
		assertEquals("set-password", queued.get(0).payload().path("template").asString());
		assertEquals(1, sender.sentTo(email).size());
		MailMessage mail = sender.sentTo(email).get(0);
		assertFalse(hasCyrillic(mail.subject() + mail.body()));
		assertTrue(link.startsWith(SET_PASSWORD_PREFIX), link);
		// and the password response is 200 and the teacher logs in with it
		password.then().statusCode(200);
		newClient().login(email, "new-password-1").then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R16-S2] A Russian-speaking teacher gets the Russian text")
	void aRussianSpeakingTeacherGetsTheRussianText() {
		// given smtp mode and a logged-in admin
		TestClient admin = loggedInAdmin();
		String email = address("anna.r16s2");

		// when the admin creates a teacher with the native language "ru" and the worker runs due jobs
		admin.post("/api/admin/teachers", teacherBody(email, "ru"));
		worker.runDue();

		// then the mail's subject and body are in Russian and carry a set-password link
		assertEquals(1, sender.sentTo(email).size());
		MailMessage mail = sender.sentTo(email).get(0);
		assertTrue(hasCyrillic(mail.subject()), mail.subject());
		assertTrue(hasCyrillic(mail.body()), mail.body());
		assertTrue(linkIn(mail).startsWith(SET_PASSWORD_PREFIX), mail.body());
	}

	@Test
	@DisplayName("[accounts/R16-S3] Reactivating a teacher with no password mails a set-password link")
	void reactivatingATeacherWithNoPasswordMailsALink() {
		// given smtp mode, a logged-in admin and a deactivated teacher who never set a password
		TestClient admin = loggedInAdmin();
		String email = address("anna.r16s3");
		UUID teacherId = createDeactivatedTeacher(email, null);

		// when the admin reactivates the teacher, the worker runs due jobs, and the mailed link sets a password
		var reactivated = admin.post("/api/admin/teachers/" + teacherId + "/reactivate");
		List<JobRows.Row> queued = jobsFor(email);
		worker.runDue();
		var password = setPassword(linkOfMail(email, 0), "new-password-1");

		// then the reactivation is 200 with exactly the property mailedTo (the teacher's address)
		reactivated.then().statusCode(200);
		assertProperties(reactivated, "mailedTo");
		reactivated.then().body("mailedTo", equalTo(email));
		// and one set-password mail is sent to it
		assertEquals(1, queued.size());
		assertEquals("set-password", queued.get(0).payload().path("template").asString());
		assertEquals(1, sender.sentTo(email).size());
		// and the link sets the password
		password.then().statusCode(200);
		newClient().login(email, "new-password-1").then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R16-S4] Reactivating a teacher who has a password mails nothing")
	void reactivatingATeacherWithAPasswordMailsNothing() {
		// given smtp mode, a logged-in admin and a deactivated teacher with a password
		TestClient admin = loggedInAdmin();
		String email = address("anna.r16s4");
		UUID teacherId = createDeactivatedTeacher(email, TEACHER_PASSWORD);

		// when the admin reactivates the teacher and the worker runs due jobs
		var reactivated = admin.post("/api/admin/teachers/" + teacherId + "/reactivate");
		worker.runDue();

		// then the response is 204 with no body, no mail is sent, and no mail.send job exists for the address
		reactivated.then().statusCode(204).body(emptyOrNullString());
		assertTrue(sender.sentTo(email).isEmpty());
		assertEquals(0, sender.calls());
		assertTrue(jobsFor(email).isEmpty());
	}

	@Test
	@DisplayName("[accounts/R16-S5] A reset link is mailed and not returned")
	void aResetLinkIsMailedAndNotReturned() {
		// given smtp mode, a logged-in admin and a teacher with a password
		TestClient admin = loggedInAdmin();
		String email = address("anna.r16s5");
		UUID teacherId = createTeacher(email, TEACHER_PASSWORD);

		// when the admin requests a reset link, the worker runs due jobs, and the mailed link sets a password
		var reset = admin.post("/api/admin/users/" + teacherId + "/reset-link");
		List<JobRows.Row> queued = jobsFor(email);
		worker.runDue();
		String link = linkOfMail(email, 0);
		var password = setPassword(link, "reset-password-1");

		// then the response is 202 with exactly the property mailedTo (the teacher's address)
		reset.then().statusCode(202);
		assertProperties(reset, "mailedTo");
		reset.then().body("mailedTo", equalTo(email));
		// and one reset-password mail is sent to it with a link that starts with the base URL
		assertEquals(1, queued.size());
		assertEquals("reset-password", queued.get(0).payload().path("template").asString());
		assertEquals(1, sender.sentTo(email).size());
		assertTrue(link.startsWith(SET_PASSWORD_PREFIX), link);
		// and the teacher logs in with the new password and not with the old one
		password.then().statusCode(200);
		newClient().login(email, "reset-password-1").then().statusCode(200);
		newClient().login(email, TEACHER_PASSWORD).then().statusCode(401);
	}

	@Test
	@DisplayName("[accounts/R16-S6] The reset mail follows the account's language")
	void theResetMailFollowsTheAccountsLanguage() {
		// given smtp mode, a logged-in admin, a student whose native language is "ru" and a second admin account
		TestClient admin = loggedInAdmin();
		String studentEmail = address("student.r16s6");
		String adminEmail = address("admin.r16s6");
		UUID studentId = createStudent(studentEmail, "student-password-1", "ru");
		UUID secondAdminId = createUser("ADMIN", "Admin Two", adminEmail, "admin-password-2", true);

		// when the admin requests a reset link for the student and for the second admin, and the worker runs
		var forStudent = admin.post("/api/admin/users/" + studentId + "/reset-link");
		var forAdmin = admin.post("/api/admin/users/" + secondAdminId + "/reset-link");
		worker.runDue();

		// then both responses are 202 with mailedTo
		forStudent.then().statusCode(202);
		assertProperties(forStudent, "mailedTo");
		forAdmin.then().statusCode(202);
		assertProperties(forAdmin, "mailedTo");
		// and the student's mail is in Russian and the second admin's mail is in English
		assertEquals(1, sender.sentTo(studentEmail).size());
		MailMessage studentMail = sender.sentTo(studentEmail).get(0);
		assertTrue(hasCyrillic(studentMail.subject()), studentMail.subject());
		assertTrue(hasCyrillic(studentMail.body()), studentMail.body());
		assertEquals(1, sender.sentTo(adminEmail).size());
		MailMessage adminMail = sender.sentTo(adminEmail).get(0);
		assertFalse(hasCyrillic(adminMail.subject() + adminMail.body()));
	}

	@Test
	@DisplayName("[accounts/R16-S7] Resending voids the older link")
	void resendingVoidsTheOlderLink() {
		// given smtp mode, a logged-in admin and a teacher with a password
		TestClient admin = loggedInAdmin();
		String email = address("anna.r16s7");
		UUID teacherId = createTeacher(email, TEACHER_PASSWORD);

		// when the admin requests a reset link twice and the worker runs due jobs
		admin.post("/api/admin/users/" + teacherId + "/reset-link");
		testClock().advance(Duration.ofSeconds(1));
		admin.post("/api/admin/users/" + teacherId + "/reset-link");
		worker.runDue();
		String first = linkOfMail(email, 0);
		String second = linkOfMail(email, 1);

		// then two mails are sent to the teacher
		assertEquals(2, sender.sentTo(email).size());
		assertNotEquals(first, second);
		// and the link of the first mail gets 410 LINK_INVALID
		setPassword(first, "first-password-1").then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		// and the link of the second mail sets a password
		setPassword(second, "second-password-1").then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R16-S8] A refused reset queues no mail")
	void aRefusedResetQueuesNoMail() {
		// given smtp mode, a logged-in admin, a deactivated teacher with a password, a second admin and an unknown id
		TestClient admin = loggedInAdmin();
		String teacherEmail = address("anna.r16s8");
		String adminEmail = address("admin.r16s8");
		UUID teacherId = createDeactivatedTeacher(teacherEmail, TEACHER_PASSWORD);
		createUser("ADMIN", "Admin Two", adminEmail, "admin-password-2", true);
		UUID ownId = idOf("admin@example.com");

		// when the admin requests a reset link for the deactivated teacher, for the own account and the unknown id
		var deactivated = admin.post("/api/admin/users/" + teacherId + "/reset-link");
		var own = admin.post("/api/admin/users/" + ownId + "/reset-link");
		var unknown = admin.post("/api/admin/users/" + UUID.randomUUID() + "/reset-link");
		worker.runDue();

		// then the responses are 409 TARGET_ACCOUNT_DEACTIVATED, 409 OWN_ACCOUNT and 404 NOT_FOUND
		deactivated.then().statusCode(409).body("code", equalTo("TARGET_ACCOUNT_DEACTIVATED"));
		own.then().statusCode(409).body("code", equalTo("OWN_ACCOUNT"));
		unknown.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
		// and no mail is sent and no mail.send job exists for these addresses
		assertEquals(0, sender.calls());
		assertTrue(mailJobs().isEmpty());
		assertTrue(jobsFor(teacherEmail).isEmpty());
		assertTrue(jobsFor(adminEmail).isEmpty());
		assertTrue(jobsFor("admin@example.com").isEmpty());
	}

	@Test
	@DisplayName("[accounts/R16-S9] A throttled address cannot get a new teacher")
	void aThrottledAddressCannotGetANewTeacher() {
		// given smtp mode, a logged-in admin and an address that has used its 5 mails of the hour
		TestClient admin = loggedInAdmin();
		String email = address("anna.r16s9");
		useUpTheThrottle(email);
		worker.runDue();
		int sentBefore = sender.sentTo(email).size();

		// when the admin creates a teacher with that email
		var created = admin.post("/api/admin/teachers", teacherBody(email, "en"));
		worker.runDue();

		// then the response is 429 with code RATE_LIMITED and a Retry-After header
		created.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		assertNotNull(created.header("Retry-After"));
		// and no account is created
		assertEquals(0, jdbc.sql("select count(*) from users where lower(email) = :email")
				.param("email", email).query(Long.class).single());
		// and no mail is sent
		assertEquals(5, jobsFor(email).size());
		assertEquals(sentBefore, sender.sentTo(email).size());
	}

	@Test
	@DisplayName("[accounts/R16-S10] A throttled address cannot reactivate a teacher")
	void aThrottledAddressCannotReactivateATeacher() {
		// given smtp mode, a logged-in admin and a deactivated teacher with no password whose address is throttled
		TestClient admin = loggedInAdmin();
		String email = address("anna.r16s10");
		UUID teacherId = createDeactivatedTeacher(email, null);
		useUpTheThrottle(email);
		worker.runDue();
		int sentBefore = sender.sentTo(email).size();

		// when the admin reactivates the teacher
		var reactivated = admin.post("/api/admin/teachers/" + teacherId + "/reactivate");
		worker.runDue();

		// then the response is 429 with code RATE_LIMITED
		reactivated.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		// and the teacher is still deactivated and no link is stored
		assertFalse(isActive(email));
		assertEquals(0, tokenCount(teacherId));
		// and no mail is sent
		assertEquals(5, jobsFor(email).size());
		assertEquals(sentBefore, sender.sentTo(email).size());
	}

	@Test
	@DisplayName("[accounts/R16-S11] A throttled address keeps its older link")
	void aThrottledAddressKeepsItsOlderLink() {
		// given smtp mode, a logged-in admin, a teacher with an unused reset link and a throttled address
		TestClient admin = loggedInAdmin();
		String email = address("anna.r16s11");
		UUID adminId = idOf("admin@example.com");
		UUID teacherId = createTeacher(email, TEACHER_PASSWORD);
		String older = createToken(teacherId, "RESET_PASSWORD", false, adminId);
		useUpTheThrottle(email);
		worker.runDue();
		int sentBefore = sender.sentTo(email).size();

		// when the admin requests a reset link for the teacher
		var reset = admin.post("/api/admin/users/" + teacherId + "/reset-link");
		worker.runDue();

		// then the response is 429 with code RATE_LIMITED and no new link is stored
		reset.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		assertEquals(1, tokenCount(teacherId));
		// and no mail is sent
		assertEquals(5, jobsFor(email).size());
		assertEquals(sentBefore, sender.sentTo(email).size());
		// and the older link still sets the password
		newClient().post("/api/password-links", Map.of("token", older, "password", "older-password-1"))
				.then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R16-S13] Teachers and students cannot call the three endpoints")
	void teachersAndStudentsCannotCallTheEndpoints() {
		// given smtp mode, a logged-in teacher and a logged-in student
		String teacherEmail = address("teacher.r16s13");
		String studentEmail = address("student.r16s13");
		String targetEmail = address("target.r16s13");
		createTeacher(teacherEmail, TEACHER_PASSWORD);
		createStudent(studentEmail, "student-password-1");
		UUID targetId = createDeactivatedTeacher(targetEmail, null);
		TestClient teacher = loggedInAs(teacherEmail);
		TestClient student = loggedInAs(studentEmail);
		long users = countRows("users");

		// when each calls the three endpoints
		var responses = List.of(
				teacher.post("/api/admin/teachers", teacherBody(address("new.r16s13"), "en")),
				teacher.post("/api/admin/teachers/" + targetId + "/reactivate"),
				teacher.post("/api/admin/users/" + targetId + "/reset-link"),
				student.post("/api/admin/teachers", teacherBody(address("new.r16s13"), "en")),
				student.post("/api/admin/teachers/" + targetId + "/reactivate"),
				student.post("/api/admin/users/" + targetId + "/reset-link"));
		worker.runDue();

		// then all six responses are 403
		responses.forEach(response -> response.then().statusCode(403));
		// and nothing changes and no mail is sent
		assertEquals(users, countRows("users"));
		assertFalse(isActive(targetEmail));
		assertEquals(0, countRows("one_time_tokens"));
		assertTrue(mailJobs().isEmpty());
		assertEquals(0, sender.calls());
	}

	@Test
	@DisplayName("[accounts/R16-S14] Without a session the three endpoints answer 401")
	void withoutASessionTheEndpointsAnswer401() {
		// given smtp mode and no session
		String targetEmail = address("target.r16s14");
		UUID targetId = createDeactivatedTeacher(targetEmail, null);
		TestClient anonymous = newClient();

		// when a client calls the three endpoints
		var created = anonymous.post("/api/admin/teachers", teacherBody(address("new.r16s14"), "en"));
		var reactivated = anonymous.post("/api/admin/teachers/" + targetId + "/reactivate");
		var reset = anonymous.post("/api/admin/users/" + targetId + "/reset-link");
		worker.runDue();

		// then all three responses are 401 and no mail is sent
		created.then().statusCode(401);
		reactivated.then().statusCode(401);
		reset.then().statusCode(401);
		assertTrue(mailJobs().isEmpty());
		assertEquals(0, sender.calls());
	}
}
