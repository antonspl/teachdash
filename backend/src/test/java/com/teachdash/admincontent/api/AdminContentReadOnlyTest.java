package com.teachdash.admincontent.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.TestClient;

/** admin-content R1: reads change nothing. */
class AdminContentReadOnlyTest extends AdminContentApiTest {

	private static final List<String> TABLES =
			List.of("courses", "lessons", "parts", "items", "answers", "lesson_access");

	@Test
	@DisplayName("[admin-content/R1-S8] Reading changes nothing")
	void readingChangesNothing() {
		// given a logged-in admin and teacher A with a course, a lesson, a part and an item, and a student with an answer to the item and an open lesson
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID student = createUser("STUDENT", "Анна Иванова", "anna@example.com", "student-pass-1", true);
		assignStudent(teacherA, student);
		UUID course = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID lesson = createLesson(teacherA, course, "Басни Крылова", 1);
		UUID part = createPart(teacherA, lesson, "Ворона и лисица", 1);
		UUID item = createItem(teacherA, part, "theory", "{\"text\": \"Басня\"}", 1, 3);
		assignCourse(course, student);
		openLesson(course, student, lesson);
		storeAnswer(student, item, course, "{\"text\": \"Ответ\"}", "unchecked");
		TestClient admin = loggedInAdmin();
		Map<String, Set<Map<String, Object>>> before = snapshot();
		assertFalse(before.get("answers").isEmpty());
		assertFalse(before.get("lesson_access").isEmpty());

		// when the admin reads the course list, the course, the lesson list and the lesson
		var list = admin.get(courses(teacherA));
		var one = admin.get(course(teacherA, course));
		var lessonList = admin.get(lessons(teacherA, course));
		var one2 = admin.get(lesson(teacherA, course, lesson));

		// then all four reads are 200 (so the reads really happened)
		list.then().statusCode(200);
		one.then().statusCode(200);
		lessonList.then().statusCode(200);
		one2.then().statusCode(200);
		// and the rows of courses, lessons, parts, items, answers and lesson access are equal to those before, updatedAt and version included
		assertEquals(before, snapshot());
	}

	private Map<String, Set<Map<String, Object>>> snapshot() {
		Map<String, Set<Map<String, Object>>> rows = new java.util.HashMap<>();
		for (String table : TABLES) {
			rows.put(table, new HashSet<>(jdbc.sql("select * from " + table).query().listOfRows()));
		}
		return rows;
	}
}
