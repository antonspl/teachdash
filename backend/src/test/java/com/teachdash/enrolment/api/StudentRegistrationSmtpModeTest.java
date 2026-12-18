package com.teachdash.enrolment.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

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

/** student-enrolment R1-S19 to R1-S25, R1-S27 and R1-S28: registering a student in smtp mode. */
class StudentRegistrationSmtpModeTest extends SmtpModeTest {

	private static final String STUDENTS = "/api/teacher/students";

	private UUID teacherId;

	private TestClient teacher() {
		teacherId = createTeacher("a@example.com", "teacher-pass-1");
		return loggedInAs("a@example.com");
	}

	private static String quotedAddress(String name) {
		return "\"" + name + "." + UUID.randomUUID().toString().substring(0, 8) + "\"@example.com";
	}

	private Response register(TestClient client, String email, String nativeLanguage) {
		return client.post(STUDENTS, teacherBody(email, nativeLanguage));
	}

	private long usersWithEmail(String email) {
		return jdbc.sql("select count(*) from users where lower(email) = lower(:email)")
				.param("email", email)
				.query(Long.class)
				.single();
	}

	private long assignmentsOf(UUID studentId) {
		return jdbc.sql("select count(*) from teacher_students where student_id = :id")
				.param("id", studentId)
				.query(Long.class)
				.single();
	}

	@Test
	@DisplayName("[student-enrolment/R1-S19] In smtp mode a new student gets the set-password link by mail only")
	void aNewStudentGetsTheSetPasswordLinkByMailOnly() {
		// given smtp mode and a logged-in teacher
		TestClient teacher = teacher();
		String email = address("anna.r1s19");

		// when the teacher registers a student with a new email, the worker runs due jobs, and the mailed link is used
		var registered = register(teacher, email, "en");
		List<JobRows.Row> queued = jobsFor(email);
		worker.runDue();
		String link = linkOfMail(email, 0);
		var password = setPassword(link, "new-password-1");
		var list = teacher.get(STUDENTS);
		var login = newClient().login(email, "new-password-1");

		// then the response is 201 with exactly the properties id and mailedTo
		registered.then().statusCode(201);
		assertProperties(registered, "id", "mailedTo");
		registered.then().body("mailedTo", equalTo(email));
		// and one mail goes to that address with an English text and a link that starts with the base URL
		assertEquals(1, queued.size());
		assertEquals("set-password", queued.get(0).payload().path("template").asString());
		assertEquals(1, sender.sentTo(email).size());
		MailMessage mail = sender.sentTo(email).get(0);
		assertFalse(hasCyrillic(mail.subject() + mail.body()));
		assertTrue(link.startsWith(SET_PASSWORD_PREFIX), link);
		// and the password response is 200
		password.then().statusCode(200);
		// and the student is in the teacher's list
		list.then().statusCode(200).body("items.id", hasItem(registered.path("id")));
		// and the student logs in with "new-password-1"
		login.then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R1-S20] In smtp mode a student with no teacher and no password is assigned and mailed a new link")
	void aStudentWithNoTeacherAndNoPasswordIsAssignedAndMailedANewLink() {
		// given smtp mode, a logged-in teacher A, and a student without a password, with no teacher, with the stored
		// email and the time zone "Europe/Moscow"
		TestClient teacher = teacher();
		String stored = address("nina.r1s20");
		UUID student = createUser("STUDENT", "Nina", stored, null, true);
		jdbc.sql("update users set time_zone = 'Europe/Moscow' where id = :id").param("id", student).update();
		String submitted = stored.toUpperCase();

		// when teacher A registers a student with that email in other letters, a different name and the time zone
		// "Europe/Berlin", the worker runs due jobs, and the mailed link is used to set the password
		var registered = teacher.post(STUDENTS,
				Map.of("name", "Other", "email", submitted, "timeZone", "Europe/Berlin", "nativeLanguage", "en"));
		worker.runDue();
		String link = linkOfMail(stored, 0);
		var password = setPassword(link, "new-password-1");
		var list = teacher.get(STUDENTS);
		var login = newClient().login(stored, "new-password-1");

		// then the response is 201 with exactly the properties id and mailedTo (the email as stored)
		registered.then().statusCode(201);
		assertProperties(registered, "id", "mailedTo");
		registered.then().body("mailedTo", equalTo(stored));
		// and one mail goes to that address with an English text and a link that starts with the base URL
		assertEquals(1, sender.sentTo(stored).size());
		MailMessage mail = sender.sentTo(stored).get(0);
		assertFalse(hasCyrillic(mail.subject() + mail.body()));
		assertTrue(link.startsWith(SET_PASSWORD_PREFIX), link);
		// and there is still exactly one account with that email, and the student keeps their name and time zone
		assertEquals(1, usersWithEmail(stored));
		assertEquals("Nina", jdbc.sql("select name from users where id = :id").param("id", student)
				.query(String.class).single());
		assertEquals("Europe/Moscow", jdbc.sql("select time_zone from users where id = :id").param("id", student)
				.query(String.class).single());
		// and the password response is 200 and the student is in teacher A's list
		password.then().statusCode(200);
		list.then().statusCode(200).body("items.id", hasItem(student.toString()));
		// and the student logs in with "new-password-1"
		login.then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R1-S21] In smtp mode the mailed link keeps an admin's unused link until one is used")
	void theMailedLinkKeepsAnAdminsUnusedLinkUntilOneIsUsed() {
		// given smtp mode, a student without a password and with no teacher, with an unused reset link issued by an
		// admin, and a logged-in teacher A
		TestClient teacher = teacher();
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		String email = address("nina.r1s21");
		UUID student = createUser("STUDENT", "Nina", email, null, true);
		String adminToken = createToken(student, "RESET_PASSWORD", false, adminId);

		// when teacher A registers a student with that email, the worker runs due jobs, the admin's link is used to
		// set the password "admin-password-1", and the mailed link to set the password "new-password-1"
		var registered = register(teacher, email, "en");
		worker.runDue();
		var adminLink = newClient().post("/api/password-links",
				Map.of("token", adminToken, "password", "admin-password-1"));
		var mailedLink = setPassword(linkOfMail(email, 0), "new-password-1");
		var login = newClient().login(email, "admin-password-1");

		// then the response is 201 with mailedTo
		registered.then().statusCode(201);
		assertProperties(registered, "id", "mailedTo");
		// and the admin's link response is 200
		adminLink.then().statusCode(200);
		// and the mailed link's response is 410 with code LINK_INVALID
		mailedLink.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		// and the student logs in with "admin-password-1"
		login.then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R1-S22] A Russian-speaking student gets the Russian text")
	void aRussianSpeakingStudentGetsTheRussianText() {
		// given smtp mode and a logged-in teacher
		TestClient teacher = teacher();
		String russian = address("anna.r1s22");
		String english = address("bea.r1s22");

		// when the teacher registers a student with the native language "ru" and a new email, then a student with
		// the native language "en" and another new email, and the worker runs due jobs
		var first = register(teacher, russian, "ru");
		var second = register(teacher, english, "en");
		worker.runDue();

		// then both responses are 201 with mailedTo
		first.then().statusCode(201);
		assertProperties(first, "id", "mailedTo");
		second.then().statusCode(201);
		assertProperties(second, "id", "mailedTo");
		// and the first mail's subject and body are in Russian and carry a set-password link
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
	@DisplayName("[student-enrolment/R1-S23] Registering answers 409 with the same code and order in smtp mode and sends no mail")
	void registeringAnswers409WithTheSameCodeAndOrderAndSendsNoMail() {
		// given smtp mode, a logged-in teacher A, a teacher account and an admin account, a student assigned to
		// teacher A, a student assigned to teacher B, and a student with no teacher and a password
		TestClient teacher = teacher();
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		String teacherEmail = address("teacher.r1s23");
		String adminEmail = address("admin.r1s23");
		String ownEmail = address("own.r1s23");
		String otherEmail = address("other.r1s23");
		String freeEmail = address("free.r1s23");
		createTeacher(teacherEmail, "teacher-pass-2");
		createAdmin(adminEmail, "admin-password-1");
		assignStudent(teacherId, createStudent(ownEmail, "student-pass-1"));
		assignStudent(teacherB, createStudent(otherEmail, "student-pass-1"));
		createStudent(freeEmail, "student-pass-1");
		long users = countRows("users");
		long assignments = countRows("teacher_students");

		// when teacher A registers a student with each of these five emails in turn and the worker runs due jobs
		List<Response> responses = List.of(
				register(teacher, teacherEmail, "en"),
				register(teacher, adminEmail, "en"),
				register(teacher, ownEmail, "en"),
				register(teacher, otherEmail, "en"),
				register(teacher, freeEmail, "en"));
		worker.runDue();

		// then the responses are 409 with codes EMAIL_TAKEN (twice), ALREADY_ENROLLED, STUDENT_EXISTS (twice)
		List<String> codes = List.of("EMAIL_TAKEN", "EMAIL_TAKEN", "ALREADY_ENROLLED", "STUDENT_EXISTS",
				"STUDENT_EXISTS");
		for (int i = 0; i < codes.size(); i++) {
			responses.get(i).then().statusCode(409).body("code", equalTo(codes.get(i)));
		}
		// and no response carries mailedTo or a link
		responses.forEach(response -> {
			assertFalse(response.asString().contains("mailedTo"), response.asString());
			assertFalse(response.asString().contains("token="), response.asString());
		});
		// and nothing is assigned or created
		assertEquals(users, countRows("users"));
		assertEquals(assignments, countRows("teacher_students"));
		// and no mail is sent
		assertTrue(mailJobs().isEmpty());
		assertEquals(0, sender.calls());
	}

	@Test
	@DisplayName("[student-enrolment/R1-S24] A throttled address cannot be registered or assigned")
	void aThrottledAddressCannotBeRegisteredOrAssigned() {
		// given smtp mode, a logged-in teacher A, an address that has used its 5 mails of the hour, and a student
		// without a password and with no teacher, with an unused set-password link issued by an admin, whose address
		// has also used its 5 mails
		TestClient teacher = teacher();
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		String newEmail = address("anna.r1s24");
		String studentEmail = address("nina.r1s24");
		UUID student = createUser("STUDENT", "Nina", studentEmail, null, true);
		String adminToken = createToken(student, "SET_PASSWORD", false, adminId);
		useUpTheThrottle(newEmail);
		useUpTheThrottle(studentEmail);
		worker.runDue();
		int sentNew = sender.sentTo(newEmail).size();
		int sentStudent = sender.sentTo(studentEmail).size();

		// when teacher A registers a student with the first address and then with the student's address
		var first = register(teacher, newEmail, "en");
		var second = register(teacher, studentEmail, "en");
		worker.runDue();

		// then both responses are 429 with code RATE_LIMITED and a Retry-After header
		assertRateLimitedWithRetryAfter(first);
		assertRateLimitedWithRetryAfter(second);
		// and no account is created for the first address
		assertEquals(0, usersWithEmail(newEmail));
		// and the second student is not in teacher A's list and has no assignment
		teacher.get(STUDENTS).then().statusCode(200).body("items.id", not(hasItem(student.toString())));
		assertEquals(0, assignmentsOf(student));
		// and no new link is stored and the admin's link still sets the password
		assertEquals(1, tokenCount(student));
		newClient().post("/api/password-links", Map.of("token", adminToken, "password", "admin-password-1"))
				.then().statusCode(200);
		// and no mail is sent
		assertEquals(5, jobsFor(newEmail).size());
		assertEquals(5, jobsFor(studentEmail).size());
		assertEquals(sentNew, sender.sentTo(newEmail).size());
		assertEquals(sentStudent, sender.sentTo(studentEmail).size());
	}

	@Test
	@DisplayName("[student-enrolment/R1-S25] An address the mail queue cannot take stores nothing")
	void anAddressTheMailQueueCannotTakeStoresNothing() {
		// given smtp mode, a logged-in teacher A, and a student without a password and with no teacher, with an
		// email the queue refuses
		TestClient teacher = teacher();
		String newEmail = quotedAddress("a,b");
		String studentEmail = quotedAddress("c,d");
		UUID student = createUser("STUDENT", "Nina", studentEmail, null, true);

		// when teacher A registers a student with the first email, then with the student's email
		var first = register(teacher, newEmail, "en");
		var second = register(teacher, studentEmail, "en");
		worker.runDue();

		// then both responses are 422 with code EMAIL_NOT_DELIVERABLE
		first.then().statusCode(422).body("code", equalTo("EMAIL_NOT_DELIVERABLE"));
		second.then().statusCode(422).body("code", equalTo("EMAIL_NOT_DELIVERABLE"));
		// and no account is created for the first address
		assertEquals(0, usersWithEmail(newEmail));
		// and the second student is not in teacher A's list and has no assignment and no new link
		teacher.get(STUDENTS).then().statusCode(200).body("items.id", not(hasItem(student.toString())));
		assertEquals(0, assignmentsOf(student));
		assertEquals(0, tokenCount(student));
		// and no mail.send job exists
		assertTrue(mailJobs().isEmpty());
	}

	@Test
	@DisplayName("[student-enrolment/R1-S27] Admins and students cannot register in smtp mode")
	void adminsAndStudentsCannotRegister() {
		// given smtp mode, a logged-in admin and a logged-in student
		TestClient admin = loggedInAdmin();
		String studentEmail = address("student.r1s27");
		createStudent(studentEmail, "student-pass-1");
		TestClient student = loggedInAs(studentEmail);
		long users = countRows("users");

		// when each registers a student with a new email through the teacher endpoint and the worker runs due jobs
		var byAdmin = register(admin, address("anna.r1s27"), "en");
		var byStudent = register(student, address("bea.r1s27"), "en");
		worker.runDue();

		// then both responses are 403
		byAdmin.then().statusCode(403);
		byStudent.then().statusCode(403);
		// and no account is created
		assertEquals(users, countRows("users"));
		// and no mail is sent
		assertTrue(mailJobs().isEmpty());
		assertEquals(0, sender.calls());
	}

	@Test
	@DisplayName("[student-enrolment/R1-S28] A deactivated teacher cannot register in smtp mode")
	void aDeactivatedTeacherCannotRegister() {
		// given smtp mode, a teacher with a session who is then deactivated, and a student without a password and
		// with no teacher
		TestClient teacher = teacher();
		String studentEmail = address("nina.r1s28");
		UUID student = createUser("STUDENT", "Nina", studentEmail, null, true);
		jdbc.sql("update users set active = false where id = :id").param("id", teacherId).update();
		String newEmail = address("anna.r1s28");

		// when the teacher registers a student with a new email and then with the student's email
		var first = register(teacher, newEmail, "en");
		var second = register(teacher, studentEmail, "en");
		worker.runDue();

		// then both responses are 401 with code UNAUTHENTICATED
		first.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		second.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		// and no account is created
		assertEquals(0, usersWithEmail(newEmail));
		// and the student is not assigned and has no new link
		assertEquals(0, assignmentsOf(student));
		assertEquals(0, tokenCount(student));
		// and no mail is sent
		assertTrue(mailJobs().isEmpty());
		assertEquals(0, sender.calls());
	}
}
