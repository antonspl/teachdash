package com.teachdash.live.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.live.support.LiveSessionApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

class LiveSessionStudentApiTest extends LiveSessionApiTest {

	@Test
	@DisplayName("[live-lesson/R3-S1] A student reads the session with a Cyrillic lesson title and sees no one else")
	void aStudentReadsTheSessionWithACyrillicLessonTitleAndSeesNoOneElse() {
		// given teacher "Мария Петрова" with the course "Литература 9 класс", the lesson "Падежи и склонения" and an active session started at T with "Анна Иванова" and "Boris", and the student "Вера" not in the session
		UUID teacher = teacher("Мария Петрова", "maria@example.com");
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID lesson = createLesson(teacher, course, "Падежи и склонения", 1);
		UUID anna = openStudent(teacher, course, lesson, "Анна Иванова", "anna@example.com");
		UUID boris = openStudent(teacher, course, lesson, "Boris", "boris@example.com");
		assignedStudent(teacher, course, "Вера", "vera@example.com");
		Instant t = Instant.now(clock);
		UUID session = createSession(teacher, course, lesson, t, null, anna, boris);
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");
		TestClient veraClient = loggedInAs("vera@example.com");

		// when "Анна Иванова", "Boris" and "Вера" each read the student session
		Response annaRead = annaClient.get(STUDENT_SESSION);
		Response borisRead = borisClient.get(STUDENT_SESSION);
		Response veraRead = veraClient.get(STUDENT_SESSION);

		// then the first two are 200 with exactly the six properties and no-store
		for (Response read : new Response[] { annaRead, borisRead }) {
			read.then().statusCode(200);
			JsonNode body = json(read);
			assertEquals(STUDENT_SESSION_KEYS, keys(body));
			assertEquals(session.toString(), body.get("id").asString());
			assertEquals(course.toString(), body.get("courseId").asString());
			assertEquals(lesson.toString(), body.get("lessonId").asString());
			assertEquals("Падежи и склонения", body.get("lessonTitle").asString());
			assertEquals("Мария Петрова", body.get("teacherName").asString());
			assertEquals(t, Instant.parse(body.get("startedAt").asString()));
			assertNoStore(read);
		}
		// and "Вера"'s response is 204 with an empty body and no-store
		assertEmpty(veraRead, 204);
		assertNoStore(veraRead);
		// and no response contains the other participant's name or id
		assertFalse(annaRead.asString().contains("Boris") || annaRead.asString().contains(boris.toString()));
		assertFalse(borisRead.asString().contains("Анна") || borisRead.asString().contains(anna.toString()));
	}

	@Test
	@DisplayName("[live-lesson/R3-S2] No session, an ended session and other roles")
	void noSessionAnEndedSessionAndOtherRoles() {
		// given "Anna" with no session, "Борис" whose session was ended, a logged-in teacher, admin, a student who is then deactivated and a client with no session
		UUID teacher = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacher, "English B1", "Past simple");
		openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Борис", "boris@example.com");
		Instant now = Instant.now(clock);
		createSession(teacher, english.course(), english.lesson(), now.minus(Duration.ofHours(2)),
				now.minus(Duration.ofHours(1)), boris);
		UUID gone = openStudent(english, "Gone", "gone@example.com");
		createAdmin("admin@example.com", "admin-password-1");
		TestClient anna = loggedInAs("anna@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");
		TestClient teacherClient = loggedInAs("a@example.com");
		TestClient admin = loggedInAs("admin@example.com");
		TestClient deactivated = loggedInAs("gone@example.com");
		deactivate(gone);
		TestClient anonymous = newClient();

		// when each of them reads the student session
		Response annaRead = anna.get(STUDENT_SESSION);
		Response borisRead = borisClient.get(STUDENT_SESSION);
		Response teacherRead = teacherClient.get(STUDENT_SESSION);
		Response adminRead = admin.get(STUDENT_SESSION);
		Response deactivatedRead = deactivated.get(STUDENT_SESSION);
		Response anonymousRead = anonymous.get(STUDENT_SESSION);

		// then "Anna" and "Борис" get 204 with an empty body and no-store
		assertEmpty(annaRead, 204);
		assertNoStore(annaRead);
		assertEmpty(borisRead, 204);
		assertNoStore(borisRead);
		// and the teacher's and the admin's are 403, the deactivated student's and the client's 401
		assertForbidden(teacherRead);
		assertForbidden(adminRead);
		assertUnauthenticated(deactivatedRead);
		assertUnauthenticated(anonymousRead);
	}

	@Test
	@DisplayName("[live-lesson/R3-S3] Closing the lesson removes the participant and the session goes on")
	void closingTheLessonRemovesTheParticipantAndTheSessionGoesOn() {
		// given an active session of teacher A with "Anna" and "Борис", both with the lesson open
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Борис", "boris@example.com");
		Instant t = Instant.now(clock);
		activeSession(english, anna, boris);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");

		// when teacher A closes the lesson for "Борис", then both students read and teacher A reads the current session
		close(teacher, english.course(), boris, english.lesson()).then().statusCode(204);
		Response borisRead = borisClient.get(STUDENT_SESSION);
		Response annaRead = annaClient.get(STUDENT_SESSION);
		Response current = teacher.get(CURRENT);

		// then "Борис"'s read is 204, "Anna"'s read is 200, and the current session is 200 with endedAt null and "Anna" only
		assertEmpty(borisRead, 204);
		annaRead.then().statusCode(200);
		current.then().statusCode(200);
		assertSession(current, english.course(), english.lesson(), t, null, "Anna");
	}

	@Test
	@DisplayName("[live-lesson/R3-S4] Unassigning and removing a student remove the participant")
	void unassigningAndRemovingAStudentRemoveTheParticipant() {
		// given an active session of teacher A with "Anna", "Борис" and "Вера"
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Борис", "boris@example.com");
		UUID vera = openStudent(english, "Вера", "vera@example.com");
		Instant t = Instant.now(clock);
		activeSession(english, anna, boris, vera);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient veraClient = loggedInAs("vera@example.com");

		// when teacher A unassigns the course from "Anna", removes "Борис" from their students, then reads the current session and "Вера" reads
		Response unassign = teacher.delete("/api/teacher/courses/" + english.course() + "/students/" + anna);
		Response remove = teacher.delete("/api/teacher/students/" + boris);
		Response current = teacher.get(CURRENT);
		Response veraRead = veraClient.get(STUDENT_SESSION);

		// then the current session is 200 with "Вера" only and endedAt null, "Вера"'s read is 200
		unassign.then().statusCode(204);
		remove.then().statusCode(204);
		current.then().statusCode(200);
		assertSession(current, english.course(), english.lesson(), t, null, "Вера");
		veraRead.then().statusCode(200);
		// and no participant row of "Anna" or "Борис" is stored
		assertEquals(0, countParticipantsOf(anna));
		assertEquals(0, countParticipantsOf(boris));
	}

	@Test
	@DisplayName("[live-lesson/R3-S5] Deactivating the teacher removes the participants")
	void deactivatingTheTeacherRemovesTheParticipants() {
		// given teacher A with a password, an active session with "Anna" and "Анна", and teacher B with an active session and "Глеб"
		UUID teacherA = createUser("TEACHER", "Teacher A", "a@example.com", "teacher-pass-1", true);
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID annaCyr = openStudent(english, "Анна", "anna-ru@example.com");
		UUID sessionA = activeSession(english, anna, annaCyr);
		UUID teacherB = teacher("Teacher B", "b@example.com");
		Teaching maths = teaching(teacherB, "Maths", "Algebra");
		UUID gleb = openStudent(maths, "Глеб", "gleb@example.com");
		activeSession(maths, gleb);
		createAdmin("admin@example.com", "admin-password-1");
		TestClient admin = loggedInAs("admin@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient annaCyrClient = loggedInAs("anna-ru@example.com");
		TestClient glebClient = loggedInAs("gleb@example.com");

		// when the admin deactivates teacher A, then the three students read
		Response deactivation = admin.post("/api/admin/teachers/" + teacherA + "/deactivate");
		Response annaRead = annaClient.get(STUDENT_SESSION);
		Response annaCyrRead = annaCyrClient.get(STUDENT_SESSION);
		Response glebRead = glebClient.get(STUDENT_SESSION);

		// then the deactivation is 204, the responses of "Anna" and "Анна" are 204, "Глеб"'s is 200
		deactivation.then().statusCode(204);
		assertEmpty(annaRead, 204);
		assertEmpty(annaCyrRead, 204);
		glebRead.then().statusCode(200);
		// and no participant of teacher A's session is stored
		assertEquals(0, jdbc.sql("select count(*) from live_session_participants where session_id = :s")
				.param("s", sessionA).query(Long.class).single());
	}

	@Test
	@DisplayName("[live-lesson/R3-S6] Deleting the lesson or the course of an active session deletes the session")
	void deletingTheLessonOrTheCourseOfAnActiveSessionDeletesTheSession() {
		// given teacher A with the course "Литература 9 класс", the lesson "Падежи и склонения" and a second lesson, an active session on the first lesson with "Анна" who has it open
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID course = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID first = createLesson(teacherA, course, "Падежи и склонения", 1);
		UUID second = createLesson(teacherA, course, "Спряжения", 2);
		UUID anna = openStudent(teacherA, course, first, "Анна", "anna@example.com");
		createAccess(course, anna, second);
		UUID session = createSession(teacherA, course, first, Instant.now(clock), null, anna);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");

		// when teacher A deletes the first lesson, then reads the session by id and the current session, "Анна" reads, and teacher A starts a session on the second lesson
		Response deleteLesson = teacher.delete("/api/teacher/courses/" + course + "/lessons/" + first);
		Response byId = teacher.get(sessionPath(session));
		Response current = teacher.get(CURRENT);
		Response annaRead = annaClient.get(STUDENT_SESSION);
		long sessionsAfterLesson = countSessions();
		long participantsAfterLesson = countParticipants();
		Response restart = start(teacher, course, second, anna);
		// and then, with the new session active, deletes the course
		Response deleteCourse = teacher.delete("/api/teacher/courses/" + course);

		// then the deletion succeeds, the read by id is 404, the current session is 204 and "Анна"'s read is 204
		deleteLesson.then().statusCode(204);
		byId.then().statusCode(404).body("code", org.hamcrest.Matchers.equalTo("NOT_FOUND"));
		assertEmpty(current, 204);
		assertEmpty(annaRead, 204);
		// and no session and no participant row of the lesson is stored
		assertEquals(0, sessionsAfterLesson);
		assertEquals(0, participantsAfterLesson);
		// and the new start is 201, the course deletion succeeds and nothing of the course is stored
		restart.then().statusCode(201);
		deleteCourse.then().statusCode(204);
		assertEquals(0, countSessions());
		assertEquals(0, countParticipants());
	}
}
