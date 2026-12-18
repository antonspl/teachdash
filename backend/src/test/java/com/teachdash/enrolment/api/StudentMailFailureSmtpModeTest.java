package com.teachdash.enrolment.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.util.AopTestUtils;

import com.teachdash.accounts.support.SmtpModeTest;
import com.teachdash.mail.domain.MailService;
import com.teachdash.support.TestClient;

/**
 * R1-S26 and R12-S17: a failure after the mail is queued. The spy runs the real enqueue and then throws; Spring resets
 * it after each test, so it does not reach other test classes.
 */
class StudentMailFailureSmtpModeTest extends SmtpModeTest {

	@MockitoSpyBean
	private MailService failingMail;

	/** The spy sits behind the transaction proxy, whose MANDATORY check would reject the stubbing call. */
	private void failAfterQueueing(String email) {
		doAnswer(invocation -> {
			invocation.callRealMethod();
			throw new IllegalStateException("failure after the mail is queued");
		}).when(AopTestUtils.<MailService>getUltimateTargetObject(failingMail)).enqueue(eq(email), any(), any(), any());
	}

	@Test
	@DisplayName("[student-enrolment/R1-S26] A failure after the mail is queued rolls everything back")
	void aFailureAfterTheMailIsQueuedRollsEverythingBack() {
		// given smtp mode, a logged-in teacher and a failure after the mail for the set-password link is queued
		createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		String email = address("anna.r1s26");
		failAfterQueueing(email);
		long users = countRows("users");

		// when the teacher registers a student with a new email and the worker runs due jobs
		var response = teacher.post("/api/teacher/students", teacherBody(email, "en"));
		worker.runDue();

		// then the response is 500
		response.then().statusCode(500);
		// and neither an account nor an assignment is created
		assertEquals(users, countRows("users"));
		assertEquals(0, countRows("teacher_students"));
		// and no mail.send job exists for that address and no mail is sent
		assertTrue(jobsFor(email).isEmpty());
		assertEquals(0, sender.calls());
	}

	@Test
	@DisplayName("[student-enrolment/R12-S17] A failure after the mail is queued rolls everything back")
	void aFailureAfterTheResetMailIsQueuedRollsEverythingBack() {
		// given smtp mode, a student assigned to teacher A, with an unused reset link issued by teacher A, and a
		// failure after the mail for the new link is queued
		UUID teacherId = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		String email = address("student.r12s17");
		UUID student = createStudent(email, "old-password-1");
		assignStudent(teacherId, student);
		String older = createToken(student, "RESET_PASSWORD", false, teacherId);
		failAfterQueueing(email);

		// when teacher A requests a reset link for the student and the worker runs due jobs
		var response = teacher.post("/api/teacher/students/" + student + "/reset-link");
		worker.runDue();

		// then the response is 500
		response.then().statusCode(500);
		// and no new link is stored and the older link still sets the password
		assertEquals(1, tokenCount(student));
		newClient().post("/api/password-links", Map.of("token", older, "password", "older-password-1"))
				.then().statusCode(200);
		// and no mail.send job exists for the student's address and no mail is sent
		assertTrue(jobsFor(email).isEmpty());
		assertEquals(0, sender.calls());
	}
}
