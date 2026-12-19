package com.teachdash.enrolment.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.accounts.support.SmtpModeTest;
import com.teachdash.mail.support.MailLogCapture;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** student-enrolment R16-S1 to R16-S5 and R16-S7 to R16-S10: the per-teacher budget of mailed links in smtp mode. */
@TestPropertySource(properties = {
		"teachdash.rate-limit.teacher-mail.max=2",
		"teachdash.rate-limit.teacher-mail.window=1h"
})
class TeacherMailLimitSmtpModeTest extends SmtpModeTest {

	private static final String STUDENTS = "/api/teacher/students";

	private UUID teacherId;

	private TestClient teacher() {
		teacherId = createTeacher("a@example.com", "teacher-pass-1");
		return loggedInAs("a@example.com");
	}

	private Response register(TestClient client, String email) {
		return client.post(STUDENTS, teacherBody(email, "en"));
	}

	/** Spends the given number of slots by registering students with new addresses; returns the new student ids. */
	private List<String> spend(TestClient teacher, int slots) {
		List<String> ids = new ArrayList<>();
		for (int i = 0; i < slots; i++) {
			var response = register(teacher, address("budget.r16"));
			response.then().statusCode(201);
			ids.add(response.path("id"));
		}
		return ids;
	}

	private UUID ownStudent(String email) {
		UUID student = createStudent(email, "old-password-1", "en");
		assignStudent(teacherId, student);
		return student;
	}

	private static String resetLink(Object student) {
		return "/api/teacher/students/" + student + "/reset-link";
	}

	private static String quotedAddress(String name) {
		return "\"" + name + "." + UUID.randomUUID().toString().substring(0, 8) + "\"@example.com";
	}

	private long usersWithEmail(String email) {
		return jdbc.sql("select count(*) from users where lower(email) = lower(:email)")
				.param("email", email)
				.query(Long.class)
				.single();
	}

	private long assignmentCount() {
		return jdbc.sql("select count(*) from teacher_students").query(Long.class).single();
	}

	@Test
	@DisplayName("[student-enrolment/R16-S1] Registering over the budget is refused")
	void registeringOverTheBudgetIsRefused() {
		// given smtp mode, a teacher budget of 2 per hour and a teacher who has used it
		TestClient teacher = teacher();
		spend(teacher, 2);
		String email = address("anna.r16s1");
		int jobsBefore = mailJobs().size();
		long assignmentsBefore = assignmentCount();
		long tokensBefore = jdbc.sql("select count(*) from one_time_tokens").query(Long.class).single();

		// when the teacher registers a student with a new email and the worker runs due jobs
		var response = register(teacher, email);
		worker.runDue();

		// then the response is 429 with code RATE_LIMITED and a Retry-After between 1 and the window in seconds
		assertMailThrottled(response);
		// and no student with that email exists, no assignment and no link are stored
		assertEquals(0, usersWithEmail(email));
		assertEquals(assignmentsBefore, assignmentCount());
		assertEquals(tokensBefore, jdbc.sql("select count(*) from one_time_tokens").query(Long.class).single());
		// and no mail is queued or sent
		assertEquals(jobsBefore, mailJobs().size());
		assertTrue(jobsFor(email).isEmpty());
		assertTrue(sender.sentTo(email).isEmpty());
	}

	@Test
	@DisplayName("[student-enrolment/R16-S2] A reset link over the budget is refused")
	void aResetLinkOverTheBudgetIsRefused() {
		// given smtp mode, a teacher budget of 2 per hour, a student assigned to the teacher with an unused reset
		// link issued by the teacher, and a teacher who has used it
		TestClient teacher = teacher();
		String email = address("student.r16s2");
		UUID student = ownStudent(email);
		String older = createToken(student, "RESET_PASSWORD", false, teacherId);
		spend(teacher, 2);
		int jobsBefore = mailJobs().size();

		// when the teacher requests a reset link for the student and the worker runs due jobs
		var response = teacher.post(resetLink(student));
		worker.runDue();

		// then the response is 429 with code RATE_LIMITED and a Retry-After between 1 and the window in seconds
		assertMailThrottled(response);
		// and no new link is stored
		assertEquals(1, tokenCount(student));
		// and no mail is queued or sent
		assertEquals(jobsBefore, mailJobs().size());
		assertTrue(jobsFor(email).isEmpty());
		assertTrue(sender.sentTo(email).isEmpty());
		// and the older link still sets the password
		setPassword(SET_PASSWORD_PREFIX + older, "older-password-1").then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R16-S3] Both endpoints share one budget")
	void bothEndpointsShareOneBudget() {
		// given smtp mode, a teacher budget of 2 per hour, and a teacher whose budget is used up by one registration
		// of a first student and one reset link for a second student
		TestClient teacher = teacher();
		UUID second = ownStudent(address("student.r16s3"));
		register(teacher, address("first.r16s3")).then().statusCode(201);
		teacher.post(resetLink(second)).then().statusCode(202);
		String third = address("third.r16s3");

		// when the teacher registers a student with a third address
		var response = register(teacher, third);

		// then the response is 429 with code RATE_LIMITED
		response.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		// and no student with the third address exists
		assertEquals(0, usersWithEmail(third));
	}

	@Test
	@DisplayName("[student-enrolment/R16-S4] Other callers are not counted")
	void otherCallersAreNotCounted() {
		// given smtp mode, a teacher budget of 2 per hour, teacher A who has used it, a student assigned to teacher A,
		// teacher B and an admin
		TestClient teacherA = teacher();
		spend(teacherA, 2);
		String studentEmail = address("student.r16s4");
		UUID student = ownStudent(studentEmail);
		createTeacher("b@example.com", "teacher-pass-1");
		TestClient teacherB = loggedInAs("b@example.com");
		TestClient admin = loggedInAdmin();
		String newEmail = address("new.r16s4");

		// when teacher B registers a student with a new email, and the admin issues a reset link for A's student
		var registered = register(teacherB, newEmail);
		var reset = admin.post("/api/admin/users/" + student + "/reset-link");
		worker.runDue();

		// then teacher B's response is 201 with mailedTo and a mail is sent
		registered.then().statusCode(201);
		assertProperties(registered, "id", "mailedTo");
		registered.then().body("mailedTo", equalTo(newEmail));
		assertEquals(1, sender.sentTo(newEmail).size());
		// and the admin's response is 202 with mailedTo
		reset.then().statusCode(202);
		assertProperties(reset, "mailedTo");
		reset.then().body("mailedTo", equalTo(studentEmail));
	}

	@Test
	@DisplayName("[student-enrolment/R16-S5] Refused calls spend no slot")
	void refusedCallsSpendNoSlot() {
		// given smtp mode, a teacher budget of 2 per hour with one slot left, a student already assigned to the
		// teacher, and a student assigned to another teacher
		TestClient teacher = teacher();
		spend(teacher, 1);
		String assignedEmail = address("assigned.r16s5");
		ownStudent(assignedEmail);
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID foreign = createStudent(address("foreign.r16s5"), "student-pass-1", "en");
		assignStudent(teacherB, foreign);
		String newEmail = address("new.r16s5");

		// when the teacher registers the already assigned student's email, requests a reset link for the other
		// teacher's student, and then registers a new student
		var first = register(teacher, assignedEmail);
		var second = teacher.post(resetLink(foreign));
		var third = register(teacher, newEmail);

		// then the first response is 409 with code ALREADY_ENROLLED
		first.then().statusCode(409).body("code", equalTo("ALREADY_ENROLLED"));
		// and the second is 404 with code NOT_FOUND
		second.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
		// and the third is 201 with mailedTo
		third.then().statusCode(201).body("mailedTo", equalTo(newEmail));
	}

	@Test
	@DisplayName("[student-enrolment/R16-S7] The refused call logs no address or link")
	void theRefusedCallLogsNoAddressOrLink() {
		// given smtp mode, a teacher budget of 2 per hour and a teacher who has used it
		TestClient teacher = teacher();
		List<String> studentIds = spend(teacher, 2);
		String email = address("anna.r16s7");

		// when the teacher registers a student with a new email and the call is refused with 429
		List<String> lines;
		Response response;
		try (MailLogCapture logs = new MailLogCapture()) {
			response = register(teacher, email);
			lines = logs.allMessages();
		}

		// then the call is refused with 429
		response.then().statusCode(429);
		// and no log line written by the call contains the address, a link or the student's id
		String local = email.substring(0, email.indexOf('@')).toLowerCase(Locale.ROOT);
		for (String line : lines) {
			String lower = line.toLowerCase(Locale.ROOT);
			assertFalse(lower.contains(local), line);
			assertFalse(lower.contains("token="), line);
			assertFalse(lower.contains("/set-password"), line);
			studentIds.forEach(id -> assertFalse(lower.contains(id.toLowerCase(Locale.ROOT)), line));
		}
	}

	@Test
	@DisplayName("[student-enrolment/R16-S8] Refusals before the budget check keep their answer")
	void refusalsBeforeTheBudgetCheckKeepTheirAnswer() {
		// given smtp mode, a teacher budget of 2 per hour, a teacher who has used it, a student already assigned to
		// the teacher, and a student of another teacher
		TestClient teacher = teacher();
		spend(teacher, 2);
		String assignedEmail = address("assigned.r16s8");
		ownStudent(assignedEmail);
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID foreign = createStudent(address("foreign.r16s8"), "student-pass-1", "en");
		assignStudent(teacherB, foreign);

		// when the teacher registers the assigned student's email and requests a reset link for the other teacher's
		// student
		var registered = register(teacher, assignedEmail);
		var reset = teacher.post(resetLink(foreign));

		// then the responses are 409 with code ALREADY_ENROLLED and 404 with code NOT_FOUND, and neither is 429
		registered.then().statusCode(409).body("code", equalTo("ALREADY_ENROLLED"));
		reset.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
	}

	@Test
	@DisplayName("[student-enrolment/R16-S9] A refused address spends its slot")
	void aRefusedAddressSpendsItsSlot() {
		// given smtp mode, a teacher budget of 2 per hour with one slot left, and an address the mail queue refuses
		TestClient teacher = teacher();
		spend(teacher, 1);
		String refused = quotedAddress("e,f");
		String valid = address("valid.r16s9");

		// when the teacher registers a student with that address, and then registers a student with a new valid
		// address
		var first = register(teacher, refused);
		var second = register(teacher, valid);

		// then the first response is 422 with code EMAIL_NOT_DELIVERABLE and nothing is stored
		first.then().statusCode(422).body("code", equalTo("EMAIL_NOT_DELIVERABLE"));
		assertEquals(0, usersWithEmail(refused));
		// and the second is 429 with code RATE_LIMITED
		second.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
	}

	@Test
	@DisplayName("[student-enrolment/R16-S10] Assigning an existing student over the budget is refused")
	void assigningAnExistingStudentOverTheBudgetIsRefused() {
		// given smtp mode, a teacher budget of 2 per hour, a teacher who has used it, and an existing student
		// account with no teacher and no password
		TestClient teacher = teacher();
		spend(teacher, 2);
		String email = address("existing.r16s10");
		UUID student = createStudent(email, null);
		int jobsBefore = mailJobs().size();
		long assignmentsBefore = assignmentCount();

		// when the teacher registers the student's email and the worker runs due jobs
		var response = register(teacher, email);
		worker.runDue();

		// then the response is 429 with code RATE_LIMITED and a Retry-After between 1 and the window in seconds
		assertMailThrottled(response);
		// and the student is not assigned to the teacher
		assertEquals(assignmentsBefore, assignmentCount());
		// and no new link is stored
		assertEquals(0, tokenCount(student));
		// and no mail is queued or sent
		assertEquals(jobsBefore, mailJobs().size());
		assertTrue(jobsFor(email).isEmpty());
		assertTrue(sender.sentTo(email).isEmpty());
	}
}
