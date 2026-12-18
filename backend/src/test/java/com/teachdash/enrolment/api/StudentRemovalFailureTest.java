package com.teachdash.enrolment.api;

import static org.hamcrest.Matchers.hasItem;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** R4-S17: a trigger fails the delete of one student's assignment only, so tests in parallel forks are not affected. */
class StudentRemovalFailureTest extends ApiTest {

	@AfterEach
	void dropTrigger() {
		jdbc.sql("drop trigger if exists fail_assignment_delete on teacher_students").update();
		jdbc.sql("drop function if exists fail_assignment_delete()").update();
	}

	@Test
	@DisplayName("[student-enrolment/R4-S17] A failed removal changes nothing")
	void aFailedRemovalChangesNothing() {
		// given a student without a password, assigned to teacher A, with an unused set-password link issued by
		// teacher A, and a database trigger that fails the delete of the assignment of this student only
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID student = createUser("STUDENT", "Student", "student@example.com", null, true);
		assignStudent(teacherA, student);
		String token = createToken(student, "SET_PASSWORD", false, teacherA);
		TestClient teacher = loggedInAs("a@example.com");
		failDeleteOfAssignmentOf(student);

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

	private void failDeleteOfAssignmentOf(UUID student) {
		jdbc.sql("""
				create function fail_assignment_delete() returns trigger as $$
				begin
					if old.student_id = '%s'::uuid then
						raise exception 'the delete of this assignment fails';
					end if;
					return old;
				end $$ language plpgsql
				""".formatted(student)).update();
		jdbc.sql("""
				create trigger fail_assignment_delete before delete on teacher_students
				for each row execute function fail_assignment_delete()
				""").update();
	}
}
