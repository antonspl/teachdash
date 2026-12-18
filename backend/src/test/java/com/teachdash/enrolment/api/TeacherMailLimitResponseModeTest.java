package com.teachdash.enrolment.api;

import static org.hamcrest.Matchers.startsWith;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** student-enrolment R16-S6: the per-teacher budget does not apply in response mode. */
@TestPropertySource(properties = {
		"teachdash.mail.delivery=response",
		"teachdash.rate-limit.teacher-mail.max=2",
		"teachdash.rate-limit.teacher-mail.window=1h"
})
class TeacherMailLimitResponseModeTest extends ApiTest {

	@Test
	@DisplayName("[student-enrolment/R16-S6] response mode is not limited")
	void responseModeIsNotLimited() {
		// given response mode, a teacher budget of 2 per hour and a teacher
		UUID teacherId = createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		UUID student = createStudent("student.r16s6@example.com", "old-password-1", "en");
		assignStudent(teacherId, student);

		// when the teacher makes more register and reset-link calls than the budget allows
		var registered = new java.util.ArrayList<io.restassured.response.Response>();
		var resets = new java.util.ArrayList<io.restassured.response.Response>();
		for (int i = 0; i < 4; i++) {
			registered.add(teacher.post("/api/teacher/students", Map.of("name", "Anna",
					"email", "reg" + i + ".r16s6@example.com", "timeZone", "UTC", "nativeLanguage", "en")));
			resets.add(teacher.post("/api/teacher/students/" + student + "/reset-link"));
		}

		// then every register response is 201 with setPasswordLink
		registered.forEach(response -> response.then().statusCode(201)
				.body("setPasswordLink", startsWith("http")));
		// and every reset-link response is 201 with link, and none is 429
		resets.forEach(response -> response.then().statusCode(201).body("link", startsWith("http")));
	}
}
