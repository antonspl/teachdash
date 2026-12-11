package com.teachdash.admincontent.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.TestClient;

import tools.jackson.databind.JsonNode;

/** admin-content R1: course list, paging, search, one course, a deactivated teacher. */
class AdminCourseReadTest extends AdminContentApiTest {

	@Test
	@DisplayName("[admin-content/R1-S1] The admin lists a teacher's courses, in en and ru")
	void theAdminListsATeachersCourses() {
		// given a logged-in admin, teacher A with three courses created at different times
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		createCourse(teacherA, "Литература 9 класс", "ru", null, Instant.parse("2026-02-01T10:00:00Z"));
		createCourse(teacherA, "English B1", "en", "en", Instant.parse("2026-01-01T10:00:00Z"));
		createCourse(teacherA, "Maths", "en", null, Instant.parse("2026-03-01T10:00:00Z"));
		TestClient admin = loggedInAdmin();

		// when the admin lists the courses of teacher A
		var response = admin.get(courses(teacherA));

		// then the response is 200 with total 3 and the courses newest first
		response.then().statusCode(200);
		JsonNode body = tree(response);
		assertEquals(3, body.get("total").asInt());
		assertEquals(List.of("Maths", "Литература 9 класс", "English B1"), titles(body.get("items")));
		// and each has exactly the course properties, the second with instruction "ru" and no target
		body.get("items").forEach(item -> assertFields(COURSE_FIELDS, item));
		assertEquals("ru", body.get("items").get(1).get("instructionLanguage").asString());
		assertTrue(body.get("items").get(1).get("targetLanguage").isNull());
	}

	@Test
	@DisplayName("[admin-content/R1-S2] Paging and a Cyrillic search work as for the teacher")
	void pagingAndACyrillicSearchWorkAsForTheTeacher() {
		// given a logged-in admin and teacher A with 25 courses, three of them "Ёлка и ёж", "елка" and "Грамматика"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		Instant base = Instant.parse("2026-01-01T10:00:00Z");
		for (int i = 0; i < 22; i++) {
			createCourse(teacherA, "Курс " + i, "ru", null, base.plusSeconds(i));
		}
		createCourse(teacherA, "Ёлка и ёж", "ru", null, base.plusSeconds(100));
		createCourse(teacherA, "елка", "ru", null, base.plusSeconds(101));
		createCourse(teacherA, "Грамматика", "ru", null, base.plusSeconds(102));
		TestClient admin = loggedInAdmin();

		// when the admin lists with size 10 and page 0, 1 and 2, with q "ЕЛКА", and with q of 201 characters
		var page0 = admin.getWithQuery(courses(teacherA), "size", "10", "page", "0");
		var page1 = admin.getWithQuery(courses(teacherA), "size", "10", "page", "1");
		var page2 = admin.getWithQuery(courses(teacherA), "size", "10", "page", "2");
		var search = admin.getWithQuery(courses(teacherA), "q", "ЕЛКА");
		var tooLong = admin.getWithQuery(courses(teacherA), "q", "Ж".repeat(201));

		// then the pages are 200 with 10, 10 and 5 items, total 25 and 25 different items
		List<JsonNode> pages = List.of(tree(page0), tree(page1), tree(page2));
		page0.then().statusCode(200);
		page1.then().statusCode(200);
		page2.then().statusCode(200);
		assertEquals(List.of(10, 10, 5), pages.stream().map(page -> page.get("items").size()).toList());
		Set<String> ids = new HashSet<>();
		for (JsonNode page : pages) {
			assertEquals(25, page.get("total").asInt());
			page.get("items").forEach(item -> ids.add(item.get("id").asString()));
		}
		assertEquals(25, ids.size());
		// and the search returns exactly "Ёлка и ёж" and "елка" with total 2
		search.then().statusCode(200);
		JsonNode found = tree(search);
		assertEquals(2, found.get("total").asInt());
		List<String> foundTitles = new ArrayList<>(titles(found.get("items")));
		java.util.Collections.sort(foundTitles);
		assertEquals(List.of("Ёлка и ёж", "елка").stream().sorted().toList(), foundTitles);
		// and the 201-character search is 400 with the error q TOO_LONG
		tooLong.then().statusCode(400);
		JsonNode tooLongBody = tree(tooLong);
		assertEquals("VALIDATION_FAILED", tooLongBody.get("code").asString());
		assertEquals(1, tooLongBody.get("errors").size());
		assertEquals("TOO_LONG", tooLongBody.get("errors").get(0).get("code").asString());
		assertEquals("q", tooLongBody.get("errors").get(0).get("field").asString());
		assertTrue(!tooLong.asString().contains("Ж"), tooLong.asString());
	}

	@Test
	@DisplayName("[admin-content/R1-S3] The admin reads one course")
	void theAdminReadsOneCourse() {
		// given a logged-in admin and teacher A with the courses "English B1" and "Литература 9 класс"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		TestClient admin = loggedInAdmin();

		// when the admin reads each course by its id under teacher A
		var englishResponse = admin.get(course(teacherA, english));
		var literatureResponse = admin.get(course(teacherA, literature));

		// then both responses are 200 with exactly the course properties
		englishResponse.then().statusCode(200);
		literatureResponse.then().statusCode(200);
		JsonNode englishBody = tree(englishResponse);
		JsonNode literatureBody = tree(literatureResponse);
		assertFields(COURSE_FIELDS, englishBody);
		assertFields(COURSE_FIELDS, literatureBody);
		// and the values equal the stored ones, the Cyrillic title unchanged
		var storedEnglish = readCourse(english);
		var storedLiterature = readCourse(literature);
		assertEquals(english.toString(), englishBody.get("id").asString());
		assertEquals(storedEnglish.title(), englishBody.get("title").asString());
		assertEquals("en", englishBody.get("instructionLanguage").asString());
		assertEquals("en", englishBody.get("targetLanguage").asString());
		assertEquals(storedEnglish.createdAt(), Instant.parse(englishBody.get("createdAt").asString()));
		assertEquals(storedEnglish.updatedAt(), Instant.parse(englishBody.get("updatedAt").asString()));
		assertEquals(literature.toString(), literatureBody.get("id").asString());
		assertEquals("Литература 9 класс", literatureBody.get("title").asString());
		assertEquals(storedLiterature.title(), literatureBody.get("title").asString());
		assertEquals("ru", literatureBody.get("instructionLanguage").asString());
		assertTrue(literatureBody.get("targetLanguage").isNull());
	}

	@Test
	@DisplayName("[admin-content/R1-S7] A deactivated teacher's content is readable")
	void aDeactivatedTeachersContentIsReadable() {
		// given a logged-in admin and the deactivated teacher "Ольга Петрова" with the course "Литература 9 класс" with the lesson "Басни Крылова"
		UUID teacher = teacherNamed("Ольга Петрова", "olga@example.com", false);
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID lesson = createLesson(teacher, course, "Басни Крылова", 1);
		TestClient admin = loggedInAdmin();

		// when the admin lists the courses, reads the course and reads the lesson
		var list = admin.get(courses(teacher));
		var one = admin.get(course(teacher, course));
		var lessonResponse = admin.get(lesson(teacher, course, lesson));

		// then all responses are 200 and carry the course title and the lesson title
		list.then().statusCode(200);
		one.then().statusCode(200);
		lessonResponse.then().statusCode(200);
		assertTrue(list.asString().contains("Литература 9 класс"));
		assertTrue(one.asString().contains("Литература 9 класс"));
		assertTrue(lessonResponse.asString().contains("Басни Крылова"));
	}
}
