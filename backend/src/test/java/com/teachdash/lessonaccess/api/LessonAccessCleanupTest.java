package com.teachdash.lessonaccess.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.lessonaccess.support.LessonAccessApiTest;
import com.teachdash.support.TestClient;

/** lesson-access R3: the existing endpoints and services end the access; the cascades do the cleanup. */
class LessonAccessCleanupTest extends LessonAccessApiTest {

	private static final String PASSWORD = "teacher-pass-1";

	private static String assignment(Object courseId, Object studentId) {
		return "/api/teacher/courses/" + courseId + "/students/" + studentId;
	}

	/** Asserts the open flags of the listed lessons, in position order. */
	private void assertOpenFlags(TestClient teacher, UUID course, UUID student, Boolean... expected) {
		list(teacher, course, student).then().statusCode(200)
				.body("$", hasSize(expected.length))
				.body("open", equalTo(List.of(expected)));
	}

	@Test
	@DisplayName("[lesson-access/R3-S1] Unassigning deletes the access to that course only")
	void unassigningDeletesTheAccessToThatCourseOnly() {
		// given a logged-in teacher A with the courses "English B1" (lesson "Greetings") and "Литература 9 класс" (lesson "Басни Крылова"), the students "Anna" and "Борис" assigned to both, and all four accesses open
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		for (UUID student : List.of(anna, boris)) {
			assignCourse(english, student);
			assignCourse(literature, student);
			createAccess(english, student, greetings);
			createAccess(literature, student, fables);
		}
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A unassigns "Anna" from "English B1", and then assigns "Anna" to "English B1" again
		var unassign = teacher.delete(assignment(english, anna));
		var assign = teacher.put(assignment(english, anna));

		// then both responses are 204
		unassign.then().statusCode(204);
		assign.then().statusCode(204);
		// and "Anna" has "Басни Крылова" open and "Greetings" closed
		assertOpenFlags(teacher, literature, anna, true);
		// and the list of the lessons of "English B1" for "Anna" shows every lesson closed
		assertOpenFlags(teacher, english, anna, false);
		// and "Борис" still has both lessons open
		assertOpenFlags(teacher, english, boris, true);
		assertOpenFlags(teacher, literature, boris, true);
	}

	@Test
	@DisplayName("[lesson-access/R3-S2] Removing a student deletes all of the student's access")
	void removingAStudentDeletesAllOfTheStudentsAccess() {
		// given teacher A with the courses "English B1" (lesson "Greetings") and "Литература 9 класс" (lesson "Басни Крылова"), the students "Anna" and "Анна" assigned to both with all their lessons open
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID annaRu = teacherStudent(teacherA, "Анна", "anna.ru@example.com");
		for (UUID student : List.of(anna, annaRu)) {
			assignCourse(english, student);
			assignCourse(literature, student);
			createAccess(english, student, greetings);
			createAccess(literature, student, fables);
		}
		// and teacher B with a course, a lesson and the student "Глеб" with the lesson open
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID course = createCourse(teacherB, "Грамматика", "ru", null);
		UUID lesson = createLesson(teacherB, course, "Глагол", 1);
		UUID gleb = teacherStudent(teacherB, "Глеб", "gleb@example.com");
		assignCourse(course, gleb);
		createAccess(course, gleb, lesson);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient teacherBClient = loggedInAs("b@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		String joinToken = createJoinLink(teacherA);

		// when teacher A removes "Anna", and then registers "Anna" again as the student of teacher A and assigns "Anna" to "English B1"
		var removal = teacher.delete("/api/teacher/students/" + anna);
		var join = annaClient.post("/api/join-links/join", Map.of("token", joinToken));
		var assign = teacher.put(assignment(english, anna));

		// then the removal response is 204
		removal.then().statusCode(204);
		join.then().statusCode(200);
		assign.then().statusCode(204);
		// and the access of "Anna" is deleted, so the list of the lessons of "English B1" for "Anna" shows every lesson closed
		assertEquals(0, jdbc.sql("select count(*) from lesson_access where student_id = :s")
				.param("s", anna).query(Long.class).single());
		assertOpenFlags(teacher, english, anna, false);
		// and "Анна" still has both lessons open
		assertOpenFlags(teacher, english, annaRu, true);
		assertOpenFlags(teacher, literature, annaRu, true);
		// and "Глеб" still has the lesson open
		assertOpenFlags(teacherBClient, course, gleb, true);
	}

	@Test
	@DisplayName("[lesson-access/R3-S3] Deactivating a teacher deletes the access of the teacher's students")
	void deactivatingATeacherDeletesTheAccessOfTheTeachersStudents() {
		// given teacher A with the course "English B1" (lesson "Greetings") and the student "Anna" assigned to it with the lesson open
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(english, anna);
		createAccess(english, anna, greetings);
		// and teacher B with a course, a lesson and the student "Глеб" with the lesson open
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID course = createCourse(teacherB, "Грамматика", "ru", null);
		UUID lesson = createLesson(teacherB, course, "Глагол", 1);
		UUID gleb = teacherStudent(teacherB, "Глеб", "gleb@example.com");
		assignCourse(course, gleb);
		createAccess(course, gleb, lesson);
		TestClient admin = loggedInAdmin();
		TestClient teacherBClient = loggedInAs("b@example.com");

		// when the admin deactivates teacher A
		var response = admin.post("/api/admin/teachers/" + teacherA + "/deactivate");

		// then the response is 204
		response.then().statusCode(204);
		// and no access of teacher A's course is stored
		assertEquals(0, jdbc.sql("select count(*) from lesson_access where course_id = :c")
				.param("c", english).query(Long.class).single());
		// and "Глеб" still has the lesson open
		assertOpenFlags(teacherBClient, course, gleb, true);
	}

	@Test
	@DisplayName("[lesson-access/R3-S4] Deleting a lesson deletes its access")
	void deletingALessonDeletesItsAccess() {
		// given a logged-in teacher A with the course "English B1" with the lessons "Greetings", "Food" and "Travel", and the students "Anna" and "Борис" assigned to it, with all three lessons open for both
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		UUID travel = createLesson(teacherA, english, "Travel", 3);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		for (UUID student : List.of(anna, boris)) {
			assignCourse(english, student);
			for (UUID lesson : List.of(greetings, food, travel)) {
				createAccess(english, student, lesson);
			}
		}
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A deletes the lesson "Food"
		var response = teacher.delete("/api/teacher/courses/" + english + "/lessons/" + food);

		// then the response is 204
		response.then().statusCode(204);
		// and no access to "Food" is stored
		assertEquals(0, jdbc.sql("select count(*) from lesson_access where lesson_id = :l")
				.param("l", food).query(Long.class).single());
		// and the list for "Anna" and for "Борис" has "Greetings" at position 1 and "Travel" at position 2, both open
		for (UUID student : List.of(anna, boris)) {
			list(teacher, english, student).then().statusCode(200)
					.body("title", equalTo(List.of("Greetings", "Travel")))
					.body("position", equalTo(List.of(1, 2)))
					.body("open", equalTo(List.of(true, true)));
		}
		// and a lesson created afterwards in the course is closed for both
		teacher.post("/api/teacher/courses/" + english + "/lessons", Map.of("title", "Dinner")).then().statusCode(201);
		for (UUID student : List.of(anna, boris)) {
			assertOpenFlags(teacher, english, student, true, true, false);
		}
	}

	@Test
	@DisplayName("[lesson-access/R3-S5] Deleting a course deletes the access to its lessons")
	void deletingACourseDeletesTheAccessToItsLessons() {
		// given a logged-in teacher A with the courses "English B1" (lesson "Greetings") and "Литература 9 класс" (lesson "Басни Крылова"), the student "Anna" assigned to both with both lessons open
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(english, anna);
		assignCourse(literature, anna);
		createAccess(english, anna, greetings);
		createAccess(literature, anna, fables);
		// and teacher B with a course, a lesson and the student "Глеб" with the lesson open
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID course = createCourse(teacherB, "Грамматика", "ru", null);
		UUID lesson = createLesson(teacherB, course, "Глагол", 1);
		UUID gleb = teacherStudent(teacherB, "Глеб", "gleb@example.com");
		assignCourse(course, gleb);
		createAccess(course, gleb, lesson);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient teacherBClient = loggedInAs("b@example.com");

		// when teacher A deletes "English B1" (no course delete endpoint exists yet, so the course row is deleted directly)
		jdbc.sql("delete from courses where id = :id").param("id", english).update();

		// then no access to "Greetings" is stored
		assertEquals(0, jdbc.sql("select count(*) from lesson_access where lesson_id = :l")
				.param("l", greetings).query(Long.class).single());
		// and "Anna" still has "Басни Крылова" open
		assertOpenFlags(teacher, literature, anna, true);
		// and "Глеб" still has the lesson open
		assertOpenFlags(teacherBClient, course, gleb, true);
	}
}
