package com.teachdash.enrolment.api;

import static org.hamcrest.Matchers.hasItem;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** R4-S17: a trigger fails the voiding of one student's links only, so tests in parallel forks are not affected. */
class StudentRemovalFailureTest extends ApiTest {

	@AfterEach
	void dropTrigger() {
		jdbc.sql("drop trigger if exists fail_link_voiding on one_time_tokens").update();
		jdbc.sql("drop function if exists fail_link_voiding()").update();
	}

	@Test
	@DisplayName("[student-enrolment/R4-S17] A failed removal changes nothing")
	void aFailedRemovalChangesNothing() {
		// given a student without a password, assigned to teacher A, with an unused set-password link issued by
		// teacher A, and a database trigger that fails the update voiding the links of this student after the assignment is deleted
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID student = createUser("STUDENT", "Student", "student@example.com", null, true);
		assignStudent(teacherA, student);
		String token = createToken(student, "SET_PASSWORD", false, teacherA);
		TestClient teacher = loggedInAs("a@example.com");
		failVoidingOfLinksOf(student);

		// when teacher A removes the student and the link is then used to set the password "new-password-1"
		var removal = teacher.delete("/api/teacher/students/" + student);
		var link = newClient().post("/api/password-links", Map.of("token", token, "password", "new-password-1"));
		var list = teacher.get("/api/teacher/students");
		var login = newClient().login("student@example.com", "new-password-1");

		// then the removal response is 500
		removal.then().statusCode(500);
		// and the student is still in teacher A's list
		list.then().statusCode(200).body("items.id", hasItem(student.toString()));
		// and the link response is 200
		link.then().statusCode(200);
		// and the student logs in with "new-password-1"
		login.then().statusCode(200);
	}

	/**
	 * Fails a link update only while the student has no assignment left, which is the voiding in the
	 * removal after the assignment delete; using the link later, with the assignment kept, still works.
	 */
	private void failVoidingOfLinksOf(UUID student) {
		jdbc.sql("""
				create function fail_link_voiding() returns trigger as $$
				begin
					if old.user_id = '%s'::uuid
							and not exists (select 1 from teacher_students where student_id = old.user_id) then
						raise exception 'the voiding of the links of this student fails';
					end if;
					return new;
				end $$ language plpgsql
				""".formatted(student)).update();
		jdbc.sql("""
				create trigger fail_link_voiding before update on one_time_tokens
				for each row execute function fail_link_voiding()
				""").update();
	}
}
