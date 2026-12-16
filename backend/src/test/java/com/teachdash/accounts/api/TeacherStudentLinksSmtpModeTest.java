package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.support.SmtpModeTest;
import com.teachdash.support.TestClient;

/** accounts R17-S6: the teacher's own student endpoints return the link in smtp mode. */
class TeacherStudentLinksSmtpModeTest extends SmtpModeTest {

	@Test
	@DisplayName("[accounts/R17-S6] The teacher's student endpoints return the link in every mode")
	void theTeachersStudentEndpointsReturnTheLinkInEveryMode() {
		// given smtp mode and a logged-in teacher
		createTeacher("teacher.r17s6@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("teacher.r17s6@example.com");
		String email = address("nina.r17s6");

		// when the teacher registers a student with a new email and requests a reset link for that student
		var registered = teacher.post("/api/teacher/students",
				Map.of("name", "Nina", "email", email, "timeZone", "UTC", "nativeLanguage", "en"));
		String studentId = registered.path("id");
		var reset = teacher.post("/api/teacher/students/" + studentId + "/reset-link");
		worker.runDue();

		// then the registration is 201 with setPasswordLink
		registered.then().statusCode(201).body("setPasswordLink", startsWith(SET_PASSWORD_PREFIX));
		// and the reset is 201 with link
		reset.then().statusCode(201).body("link", startsWith(SET_PASSWORD_PREFIX));
		// and no mail is sent
		assertTrue(sender.sent().isEmpty(), sender.sent().toString());
	}
}
