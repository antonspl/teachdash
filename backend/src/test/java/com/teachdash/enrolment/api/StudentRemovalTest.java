package com.teachdash.enrolment.api;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/** R4. */
class StudentRemovalTest extends ApiTest {

	private static final String STUDENTS = "/api/teacher/students";
	private static final String TEACHERS = "/api/student/teachers";
	private static final String JOIN = "/api/join-links/join";

	private UUID teacher(String name, String email) {
		return createUser("TEACHER", name, email, "teacher-pass-1", true);
	}

	@Test
	@DisplayName("[student-enrolment/R4-S1] Removed student disappears from the lists")
	void removedStudentDisappearsFromTheLists() {
		// given a student with a password, assigned to teacher A
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID student = createStudent("student@example.com", "student-pass-1");
		assignStudent(teacherA, student);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient studentClient = loggedInAs("student@example.com");

		// when teacher A removes the student
		var response = teacher.delete(STUDENTS + "/" + student);

		// then the response is 204, the student is not in teacher A's list, teacher A is not in the student's list
		response.then().statusCode(204);
		teacher.get(STUDENTS).then().statusCode(200)
				.body("items.id", not(hasItem(student.toString())))
				.body("total", equalTo(0));
		studentClient.get(TEACHERS).then().statusCode(200).body("id", not(hasItem(teacherA.toString())));
		// and the student can still log in
		newClient().login("student@example.com", "student-pass-1").then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R4-S3] Removal keeps the account and invalidates the unused link")
	void removalKeepsTheAccountAndInvalidatesTheUnusedLink() {
		// given a student without a password, assigned to teacher A, with an unused set-password link issued by teacher A, and a logged-in admin
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID student = createUser("STUDENT", "Student", "student@example.com", null, true);
		assignStudent(teacherA, student);
		String token = createToken(student, "SET_PASSWORD", false, teacherA);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();

		// when teacher A removes the student, the link is then used to set the password "new-password-1", and the admin looks up the student's email
		var removal = teacher.delete(STUDENTS + "/" + student);
		var link = newClient().post("/api/password-links", Map.of("token", token, "password", "new-password-1"));
		var login = newClient().login("student@example.com", "new-password-1");
		var lookup = admin.post("/api/admin/students/lookup", Map.of("email", "student@example.com"));

		// then the removal response is 204, the link response is 410 with code LINK_INVALID, logging in with "new-password-1" returns 401, and the lookup response is 200
		removal.then().statusCode(204);
		link.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		login.then().statusCode(401);
		lookup.then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R4-S4] Another teacher's student is not found")
	void anotherTeachersStudentIsNotFound() {
		// given a student without a password, assigned only to teacher B, with an unused set-password link issued by teacher B
		teacher("Teacher A", "a@example.com");
		UUID teacherB = teacher("Teacher B", "b@example.com");
		UUID student = createUser("STUDENT", "Student", "student@example.com", null, true);
		assignStudent(teacherB, student);
		String token = createToken(student, "SET_PASSWORD", false, teacherB);
		TestClient a = loggedInAs("a@example.com");
		TestClient b = loggedInAs("b@example.com");

		// when teacher A removes that student, and then an id with no account
		var foreign = a.delete(STUDENTS + "/" + student);
		var unknown = a.delete(STUDENTS + "/" + UUID.randomUUID());

		// then both responses are 404 with code NOT_FOUND, the student is still in teacher B's list, and the link still sets the password
		foreign.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
		unknown.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
		b.get(STUDENTS).then().statusCode(200).body("items.id", hasItem(student.toString()));
		newClient().post("/api/password-links", Map.of("token", token, "password", "new-password-1"))
				.then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R4-S13] Removal keeps an admin's reset link")
	void removalKeepsAnAdminsResetLink() {
		// given a student with a password, assigned to teacher A, with an unused reset link issued by an admin
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID student = createStudent("student@example.com", "student-pass-1");
		assignStudent(teacherA, student);
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		String token = createToken(student, "RESET_PASSWORD", false, adminId);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A removes the student and the link is then used to set the password "new-password-1"
		var removal = teacher.delete(STUDENTS + "/" + student);
		var link = newClient().post("/api/password-links", Map.of("token", token, "password", "new-password-1"));

		// then the removal response is 204, the link response is 200, and the student logs in with "new-password-1"
		removal.then().statusCode(204);
		link.then().statusCode(200);
		newClient().login("student@example.com", "new-password-1").then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R4-S15] Removal invalidates the teacher's reset link")
	void removalInvalidatesTheTeachersResetLink() {
		// given a student with the password "old-password-1", assigned to teacher A, with an unused reset link issued by teacher A
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID student = createStudent("student@example.com", "old-password-1");
		assignStudent(teacherA, student);
		String token = createToken(student, "RESET_PASSWORD", false, teacherA);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A removes the student and the link is then used to set the password "new-password-1"
		var removal = teacher.delete(STUDENTS + "/" + student);
		var link = newClient().post("/api/password-links", Map.of("token", token, "password", "new-password-1"));
		var newLogin = newClient().login("student@example.com", "new-password-1");
		var oldLogin = newClient().login("student@example.com", "old-password-1");

		// then the removal response is 204, the link response is 410 with code LINK_INVALID
		removal.then().statusCode(204);
		link.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		// and logging in with "new-password-1" returns 401, and the student logs in with "old-password-1"
		newLogin.then().statusCode(401);
		oldLogin.then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R4-S16] Removal keeps an admin's link that the teacher's newer link did not void")
	void removalKeepsAnAdminsLinkThatTheTeachersNewerLinkDidNotVoid() {
		// given a student with a password, assigned to teacher A, with an unused reset link issued by an admin
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID student = createStudent("student@example.com", "student-pass-1");
		assignStudent(teacherA, student);
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		String adminToken = createToken(student, "RESET_PASSWORD", false, adminId);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A requests a reset link for the student and then removes the student, the teacher's link is then used to set the password "teacher-password-1", and the admin's link to set the password "admin-password-1"
		var issued = teacher.post(STUDENTS + "/" + student + "/reset-link");
		var removal = teacher.delete(STUDENTS + "/" + student);
		String teacherToken = issued.statusCode() == 201 ? tokenFrom(issued.path("link")) : "missing-token";
		var teacherLink = newClient().post("/api/password-links",
				Map.of("token", teacherToken, "password", "teacher-password-1"));
		var adminLink = newClient().post("/api/password-links",
				Map.of("token", adminToken, "password", "admin-password-1"));
		var login = newClient().login("student@example.com", "admin-password-1");

		// then the removal response is 204
		removal.then().statusCode(204);
		// and the teacher's link response is 410 with code LINK_INVALID
		teacherLink.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		// and the admin's link response is 200
		adminLink.then().statusCode(200);
		// and the student logs in with "admin-password-1"
		login.then().statusCode(200);
	}

	@Test
	@DisplayName("[student-enrolment/R4-S14] Removed student can join the same teacher again")
	void removedStudentCanJoinTheSameTeacherAgain() {
		// given a student with a password and a session, assigned to teacher A, and teacher A's join link
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID student = createStudent("student@example.com", "student-pass-1");
		assignStudent(teacherA, student);
		String token = createJoinLink(teacherA);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient studentClient = loggedInAs("student@example.com");

		// when teacher A removes the student and then registers a student with that email, and the student then joins through teacher A's link
		var removal = teacher.delete(STUDENTS + "/" + student);
		var registration = teacher.post(STUDENTS,
				Map.of("name", "Student", "email", "student@example.com", "timeZone", "UTC", "nativeLanguage", "en"));
		var join = studentClient.post(JOIN, Map.of("token", token));

		// then the removal response is 204, the registration response is 409 with code STUDENT_EXISTS
		removal.then().statusCode(204);
		registration.then().statusCode(409).body("code", equalTo("STUDENT_EXISTS"));
		// and the join response is 200
		join.then().statusCode(200);
		// and the student is in teacher A's list
		teacher.get(STUDENTS).then().statusCode(200).body("items.id", contains(student.toString()));
	}

	@Test
	@DisplayName("[student-enrolment/R4-S5] Removing twice is not found")
	void removingTwiceIsNotFound() {
		// given a student assigned to teacher A
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID student = createStudent("student@example.com", "student-pass-1");
		assignStudent(teacherA, student);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A removes the student twice
		var first = teacher.delete(STUDENTS + "/" + student);
		var second = teacher.delete(STUDENTS + "/" + student);

		// then the first response is 204 and the second is 404 with code NOT_FOUND
		first.then().statusCode(204);
		second.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
	}

	@Test
	@DisplayName("[student-enrolment/R4-S6] Malformed id is not found")
	void malformedIdIsNotFound() {
		// given a logged-in teacher
		teacher("Teacher A", "a@example.com");
		TestClient teacher = loggedInAs("a@example.com");

		// when the teacher removes the id "not-a-uuid"
		var response = teacher.delete(STUDENTS + "/not-a-uuid");

		// then the response is 404 with code NOT_FOUND
		response.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
	}

	@Test
	@DisplayName("[student-enrolment/R4-S7] Removed student can join another teacher")
	void removedStudentCanJoinAnotherTeacher() {
		// given a student with a password and a session, assigned to teacher A, and teacher B with a session and a join link
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID teacherB = teacher("Teacher B", "b@example.com");
		UUID student = createStudent("student@example.com", "student-pass-1");
		assignStudent(teacherA, student);
		String token = createJoinLink(teacherB);
		TestClient a = loggedInAs("a@example.com");
		TestClient b = loggedInAs("b@example.com");
		TestClient studentClient = loggedInAs("student@example.com");

		// when teacher A removes the student, teacher B registers a student with that email, the student then joins through teacher B's link, and teacher A then registers a student with that email
		var removal = a.delete(STUDENTS + "/" + student);
		var byB = b.post(STUDENTS,
				Map.of("name", "Student", "email", "student@example.com", "timeZone", "UTC", "nativeLanguage", "en"));
		var join = studentClient.post(JOIN, Map.of("token", token));
		var byA = a.post(STUDENTS,
				Map.of("name", "Student", "email", "student@example.com", "timeZone", "UTC", "nativeLanguage", "en"));

		// then the removal response is 204, teacher B's registration response is 409 with code STUDENT_EXISTS
		removal.then().statusCode(204);
		byB.then().statusCode(409).body("code", equalTo("STUDENT_EXISTS"));
		// and the join response is 200, teacher A's response is 409 with code STUDENT_EXISTS
		join.then().statusCode(200);
		byA.then().statusCode(409).body("code", equalTo("STUDENT_EXISTS"));
		// and the student is in teacher B's list and not in teacher A's
		b.get(STUDENTS).then().statusCode(200).body("items.id", hasItem(student.toString()));
		a.get(STUDENTS).then().statusCode(200).body("items.id", not(hasItem(student.toString())));
		// and teacher B's request for the student's details returns 200 and teacher A's returns 404
		b.get(STUDENTS + "/" + student).then().statusCode(200);
		a.get(STUDENTS + "/" + student).then().statusCode(404);
		// and teacher B is the only entry in the student's list of teachers
		studentClient.get(TEACHERS).then().statusCode(200).body("id", contains(teacherB.toString()));
	}

	@Test
	@DisplayName("[student-enrolment/R4-S8] Students and admins cannot remove")
	void studentsAndAdminsCannotRemove() {
		// given a student assigned to teacher A, a logged-in student and a logged-in admin
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID student = createStudent("student@example.com", "student-pass-1");
		assignStudent(teacherA, student);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient studentClient = loggedInAs("student@example.com");
		TestClient admin = loggedInAdmin();

		// when the logged-in student and the admin each remove that student through the teacher endpoint
		var byStudent = studentClient.delete(STUDENTS + "/" + student);
		var byAdmin = admin.delete(STUDENTS + "/" + student);

		// then both responses are 403, and the student is still in teacher A's list
		byStudent.then().statusCode(403);
		byAdmin.then().statusCode(403);
		teacher.get(STUDENTS).then().statusCode(200).body("items.id", hasItem(student.toString()));
	}

	@Test
	@DisplayName("[student-enrolment/R4-S9] Removing requires a session")
	void removingRequiresASession() {
		// given a student assigned to teacher A and a client with a valid CSRF token and no session
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID student = createStudent("student@example.com", "student-pass-1");
		assignStudent(teacherA, student);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient anonymous = newClient();

		// when the client removes that student
		var response = anonymous.delete(STUDENTS + "/" + student);

		// then the response is 401 with code UNAUTHENTICATED, and the student is still in teacher A's list
		response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		teacher.get(STUDENTS).then().statusCode(200).body("items.id", hasItem(student.toString()));
	}

	@Test
	@DisplayName("[student-enrolment/R4-S10] Request without a CSRF token is rejected")
	void requestWithoutCsrfTokenIsRejected() {
		// given a student assigned to teacher A
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID student = createStudent("student@example.com", "student-pass-1");
		assignStudent(teacherA, student);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A removes the student without a CSRF token
		var response = teacher.snapshot().withoutCsrfHeader().delete(STUDENTS + "/" + student);

		// then the response is 403 with code CSRF_INVALID, and the student is still in teacher A's list
		response.then().statusCode(403).body("code", equalTo("CSRF_INVALID"));
		teacher.get(STUDENTS).then().statusCode(200).body("items.id", hasItem(student.toString()));
	}

	@Test
	@DisplayName("[student-enrolment/R4-S11] Teacher's other students stay")
	void teachersOtherStudentsStay() {
		// given teacher A with students S1 and S2
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID s1 = createStudent("s1@example.com", "student-pass-1");
		UUID s2 = createStudent("s2@example.com", "student-pass-1");
		assignStudent(teacherA, s1);
		assignStudent(teacherA, s2);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A removes S1
		var response = teacher.delete(STUDENTS + "/" + s1);

		// then the response is 204, and teacher A's list contains S2 only
		response.then().statusCode(204);
		teacher.get(STUDENTS).then().statusCode(200).body("items.id", contains(s2.toString()));
	}
}
