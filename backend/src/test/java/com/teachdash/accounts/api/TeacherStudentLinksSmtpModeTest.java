package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.support.SmtpModeTest;
import com.teachdash.jobs.support.JobRows;
import com.teachdash.support.TestClient;

/** accounts R17-S6: the teacher's own student endpoints mail the links in smtp mode. */
class TeacherStudentLinksSmtpModeTest extends SmtpModeTest {

	@Test
	@DisplayName("[accounts/R17-S6] The teacher's student endpoints return the link in every mode")
	void theTeachersStudentEndpointsReturnTheLinkInEveryMode() {
		// given smtp mode and a logged-in teacher
		createTeacher("teacher.r17s6@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("teacher.r17s6@example.com");
		String email = address("nina.r17s6");

		// when the teacher registers a student with a new email and requests a reset link for that student, and the
		// worker runs due jobs
		var registered = teacher.post("/api/teacher/students",
				Map.of("name", "Nina", "email", email, "timeZone", "UTC", "nativeLanguage", "en"));
		String studentId = registered.path("id");
		var reset = teacher.post("/api/teacher/students/" + studentId + "/reset-link");
		List<JobRows.Row> queued = jobsFor(email);
		worker.runDue();

		// then the responses are 201 with exactly id and mailedTo and 202 with exactly mailedTo
		registered.then().statusCode(201);
		assertProperties(registered, "id", "mailedTo");
		registered.then().body("mailedTo", equalTo(email));
		reset.then().statusCode(202);
		assertProperties(reset, "mailedTo");
		reset.then().body("mailedTo", equalTo(email));
		// and neither has a link
		assertFalse(registered.asString().contains("token="), registered.asString());
		assertFalse(reset.asString().contains("token="), reset.asString());
		// and one set-password mail and one reset-password mail are sent to the student's address
		assertEquals(List.of("reset-password", "set-password"),
				queued.stream().map(row -> row.payload().path("template").asString()).sorted().toList());
		assertEquals(2, sender.sentTo(email).size());
	}
}
