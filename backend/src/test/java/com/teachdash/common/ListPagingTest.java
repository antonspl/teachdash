package com.teachdash.common;

import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** list-paging R1: the admin's teacher list and a teacher's students and courses. */
class ListPagingTest extends ApiTest {

	private static final String TEACHERS = "/api/admin/teachers";
	private static final String STUDENTS = "/api/teacher/students";
	private static final String COURSES = "/api/teacher/courses";

	@Test
	@DisplayName("[list-paging/R1-S1] Pages and the total")
	void pagesAndTheTotal() {
		// given a logged-in admin and 25 teachers
		TestClient admin = loggedInAdmin();
		for (int i = 0; i < 25; i++) {
			teacher("Teacher %02d".formatted(i), i);
		}

		// when the admin lists teachers with size 10 and page 0, 1 and 2
		Response first = admin.getWithQuery(TEACHERS, "size", "10", "page", "0");
		Response second = admin.getWithQuery(TEACHERS, "size", "10", "page", "1");
		Response third = admin.getWithQuery(TEACHERS, "size", "10", "page", "2");

		// then the responses are 200 with 10, 10 and 5 items, total 25 each time, and the 25 items are all different
		first.then().statusCode(200).body("items", hasSize(10)).body("total", equalTo(25));
		second.then().statusCode(200).body("items", hasSize(10)).body("total", equalTo(25));
		third.then().statusCode(200).body("items", hasSize(5)).body("total", equalTo(25));
		Set<String> ids = new HashSet<>();
		for (Response response : List.of(first, second, third)) {
			ids.addAll(response.jsonPath().getList("items.id", String.class));
		}
		assertEquals(25, ids.size());
	}

	@Test
	@DisplayName("[list-paging/R1-S2] Defaults are page 0 and size 20")
	void defaultsArePage0AndSize20() {
		// given a logged-in admin and 21 teachers
		TestClient admin = loggedInAdmin();
		for (int i = 0; i < 21; i++) {
			teacher("Teacher %02d".formatted(i), i);
		}

		// when the admin lists teachers with no page and no size
		Response defaults = admin.get(TEACHERS);
		Response explicit = admin.getWithQuery(TEACHERS, "page", "0", "size", "20");

		// then the response is 200 with 20 items and total 21, the same items as page 0 and size 20
		defaults.then().statusCode(200).body("items", hasSize(20)).body("total", equalTo(21));
		assertEquals(explicit.jsonPath().getList("items.id"), defaults.jsonPath().getList("items.id"));
	}

	@Test
	@DisplayName("[list-paging/R1-S3] A page past the end is empty")
	void aPagePastTheEndIsEmpty() {
		// given a logged-in admin and 25 teachers
		TestClient admin = loggedInAdmin();
		for (int i = 0; i < 25; i++) {
			teacher("Teacher %02d".formatted(i), i);
		}

		// when the admin lists teachers with size 10 and page 5
		Response response = admin.getWithQuery(TEACHERS, "size", "10", "page", "5");

		// then the response is 200 with empty items and total 25
		response.then().statusCode(200).body("items", hasSize(0)).body("total", equalTo(25));
	}

	@Test
	@DisplayName("[list-paging/R1-S4] Out-of-range paging parameters are rejected")
	void outOfRangePagingParametersAreRejected() {
		// given a logged-in admin, a logged-in teacher with a student and a course
		TestClient admin = loggedInAdmin();
		UUID teacherId = createTeacher("teacher@example.com", "teacher-pass-1");
		UUID student = createUser("STUDENT", "Student", "student@example.com", "student-pass-1", true);
		assignStudent(teacherId, student);
		createCourse(teacherId, "Course", "en", "en");
		TestClient teacher = loggedInAs("teacher@example.com");

		// when the admin lists teachers, and the teacher lists students and courses, each with the bad values
		// then every response is 400 VALIDATION_FAILED with the exact error and no body contains "abc"
		for (var call : List.of(Map.entry(admin, TEACHERS), Map.entry(teacher, STUDENTS),
				Map.entry(teacher, COURSES))) {
			TestClient client = call.getKey();
			String path = call.getValue();
			assertRejected(client.getWithQuery(path, "page", "-1"), "page", "INVALID_FORMAT");
			assertRejected(client.getWithQuery(path, "size", "0"), "size", "INVALID_FORMAT");
			assertRejected(client.getWithQuery(path, "size", "101"), "size", "INVALID_FORMAT");
			assertRejected(client.getWithQuery(path, "size", "1.5"), "size", "INVALID_TYPE");
			assertRejected(client.getWithQuery(path, "page", "abc"), "page", "INVALID_TYPE");
			// and size 100 is accepted
			client.getWithQuery(path, "size", "100").then().statusCode(200);
		}
	}

	@Test
	@DisplayName("[list-paging/R1-S5] A search text over 200 characters is rejected")
	void aSearchTextOver200CharactersIsRejected() {
		// given a logged-in admin, a logged-in teacher with a student and a course
		TestClient admin = loggedInAdmin();
		UUID teacherId = createTeacher("teacher@example.com", "teacher-pass-1");
		UUID student = createUser("STUDENT", "Student", "student@example.com", "student-pass-1", true);
		assignStudent(teacherId, student);
		createCourse(teacherId, "Course", "en", "en");
		TestClient teacher = loggedInAs("teacher@example.com");

		// when the admin lists teachers, and the teacher lists students and courses, each with q of 201 and then 200 letters
		for (var call : List.of(Map.entry(admin, TEACHERS), Map.entry(teacher, STUDENTS),
				Map.entry(teacher, COURSES))) {
			TestClient client = call.getKey();
			String path = call.getValue();
			Response tooLong = client.getWithQuery(path, "q", "Ж".repeat(201));
			Response longest = client.getWithQuery(path, "q", "Ж".repeat(200));

			// then the first is 400 VALIDATION_FAILED with the exact error and no "Ж", the second is 200 and empty
			String body = tooLong.asString();
			tooLong.then().statusCode(400)
					.body("code", equalTo("VALIDATION_FAILED"))
					.body("errors", equalTo(List.of(error("q", "TOO_LONG"))));
			assertEquals(false, body.contains("Ж"), body);
			longest.then().statusCode(200).body("items", hasSize(0)).body("total", equalTo(0));
		}
	}

	@Test
	@DisplayName("[list-paging/R1-S6] A blank search text is no filter")
	void aBlankSearchTextIsNoFilter() {
		// given a logged-in admin and the teachers "Анна Иванова" and "Boris Smith"
		TestClient admin = loggedInAdmin();
		teacher("Анна Иванова", 1);
		teacher("Boris Smith", 2);

		// when the admin lists teachers with q "", three spaces, a no-break space and a tab, and no q
		List<Response> responses = List.of(
				admin.getWithQuery(TEACHERS, "q", ""),
				admin.getWithQuery(TEACHERS, "q", "   "),
				admin.getWithQuery(TEACHERS, "q", "\u00A0\t"),
				admin.get(TEACHERS));

		// then all four responses are 200 with both teachers in items and total 2
		for (Response response : responses) {
			response.then().statusCode(200)
					.body("items.name", containsInAnyOrder("Анна Иванова", "Boris Smith"))
					.body("total", equalTo(2));
		}
	}

	@Test
	@DisplayName("[list-paging/R1-S7] Search ignores case in Latin and Cyrillic")
	void searchIgnoresCaseInLatinAndCyrillic() {
		// given a logged-in admin and the teachers "Петров", "Иванов" and "petrov"
		TestClient admin = loggedInAdmin();
		teacher("Петров", 1);
		teacher("Иванов", 2);
		teacher("petrov", 3);

		// when the admin lists teachers with q "ПЕТР", "петр", "Petr" and "PETROV"
		// then the first two have items "Петров" only, the last two "petrov" only, each with total 1
		assertNames(admin.getWithQuery(TEACHERS, "q", "ПЕТР"), "Петров");
		assertNames(admin.getWithQuery(TEACHERS, "q", "петр"), "Петров");
		assertNames(admin.getWithQuery(TEACHERS, "q", "Petr"), "petrov");
		assertNames(admin.getWithQuery(TEACHERS, "q", "PETROV"), "petrov");
	}

	@Test
	@DisplayName("[list-paging/R1-S8] Search treats ё and е as equal")
	void searchTreatsYoAndYeAsEqual() {
		// given a logged-in admin and the teachers "Фёдор", "ФЁКЛА", "Федя" and "Федор"
		TestClient admin = loggedInAdmin();
		teacher("Фёдор", 1);
		teacher("ФЁКЛА", 2);
		teacher("Федя", 3);
		teacher("Федор", 4);

		// when the admin lists teachers with q "федор", "ФЁДОР", "фекла" and "фёд"
		// then the first two have exactly "Федор" and "Фёдор", the third "ФЁКЛА", the fourth "Федя", "Федор" and "Фёдор"
		assertNames(admin.getWithQuery(TEACHERS, "q", "федор"), "Федор", "Фёдор");
		assertNames(admin.getWithQuery(TEACHERS, "q", "ФЁДОР"), "Федор", "Фёдор");
		assertNames(admin.getWithQuery(TEACHERS, "q", "фекла"), "ФЁКЛА");
		assertNames(admin.getWithQuery(TEACHERS, "q", "фёд"), "Федя", "Федор", "Фёдор");
	}

	@Test
	@DisplayName("[list-paging/R1-S9] Search wildcards and backslash match themselves")
	void searchWildcardsAndBackslashMatchThemselves() {
		// given a logged-in admin and the teachers "100% Anna", "Anna_B", "AnnaXB", "C:\dir" and "Annabel"
		TestClient admin = loggedInAdmin();
		teacher("100% Anna", 1);
		teacher("Anna_B", 2);
		teacher("AnnaXB", 3);
		teacher("C:\\dir", 4);
		teacher("Annabel", 5);

		// when the admin lists teachers with q "%", "a_b" and "\"
		// then the items are "100% Anna" only, "Anna_B" only and "C:\dir" only, each with total 1
		assertNames(admin.getWithQuery(TEACHERS, "q", "%"), "100% Anna");
		assertNames(admin.getWithQuery(TEACHERS, "q", "a_b"), "Anna_B");
		assertNames(admin.getWithQuery(TEACHERS, "q", "\\"), "C:\\dir");
	}

	@Test
	@DisplayName("[list-paging/R1-S10] A search text is a trimmed substring")
	void aSearchTextIsATrimmedSubstring() {
		// given a logged-in admin and the teachers "Анна Иванова", "Ivan Petrov" and "Boris"
		TestClient admin = loggedInAdmin();
		teacher("Анна Иванова", 1);
		teacher("Ivan Petrov", 2);
		teacher("Boris", 3);

		// when the admin lists teachers with q "  нна  " and with q "van"
		// then the first has "Анна Иванова" only and the second "Ivan Petrov" only, each with total 1
		assertNames(admin.getWithQuery(TEACHERS, "q", "  нна  "), "Анна Иванова");
		assertNames(admin.getWithQuery(TEACHERS, "q", "van"), "Ivan Petrov");
	}

	@Test
	@DisplayName("[list-paging/R1-S11] Search and paging work together")
	void searchAndPagingWorkTogether() {
		// given a logged-in admin, 12 teachers whose names contain "Иван" and 13 whose names do not
		TestClient admin = loggedInAdmin();
		for (int i = 0; i < 12; i++) {
			teacher("Иван %02d".formatted(i), i);
		}
		for (int i = 12; i < 25; i++) {
			teacher("Борис %02d".formatted(i), i);
		}

		// when the admin lists teachers with q "иван", size 5 and page 2
		Response response = admin.getWithQuery(TEACHERS, "q", "иван", "size", "5", "page", "2");

		// then the response is 200 with 2 items, all containing "Иван", and total 12
		response.then().statusCode(200).body("items", hasSize(2)).body("total", equalTo(12));
		for (String name : response.jsonPath().getList("items.name", String.class)) {
			assertEquals(true, name.contains("Иван"), name);
		}
	}

	@Test
	@DisplayName("[list-paging/R1-S12] Rows with equal names keep a stable order across pages")
	void rowsWithEqualNamesKeepAStableOrderAcrossPages() {
		// given a logged-in admin and five teachers named "Анна Иванова" with ids ending 0001 to 0005, inserted 3, 5, 1, 4, 2
		TestClient admin = loggedInAdmin();
		for (int n : new int[] { 3, 5, 1, 4, 2 }) {
			createUser(fixedId(n), "TEACHER", "Анна Иванова", "t" + n + "@example.com", "teacher-pass-1", true, "en");
		}

		// when the admin lists teachers with size 2 and page 0, 1 and 2
		List<List<String>> pages = new ArrayList<>();
		for (int page = 0; page < 3; page++) {
			Response response = admin.getWithQuery(TEACHERS, "size", "2", "page", String.valueOf(page));
			response.then().statusCode(200);
			pages.add(response.jsonPath().getList("items.id", String.class));
		}

		// then the pages hold the ids 0001 and 0002, 0003 and 0004, and 0005
		assertEquals(
				List.of(
						List.of(fixedId(1).toString(), fixedId(2).toString()),
						List.of(fixedId(3).toString(), fixedId(4).toString()),
						List.of(fixedId(5).toString())),
				pages);
	}

	@Test
	@DisplayName("[list-paging/R1-S13] Another teacher's rows are not returned or counted")
	void anotherTeachersRowsAreNotReturnedOrCounted() {
		// given teacher A with the student "Anna A" and the course "Anna course A", and teacher B with two of each
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		assignStudent(teacherA, createUser("STUDENT", "Anna A", "sa@example.com", "student-pass-1", true));
		assignStudent(teacherB, createUser("STUDENT", "Anna B1", "sb1@example.com", "student-pass-1", true));
		assignStudent(teacherB, createUser("STUDENT", "Anna B2", "sb2@example.com", "student-pass-1", true));
		createCourse(teacherA, "Anna course A", "en", "en");
		createCourse(teacherB, "Anna course B1", "en", "en");
		createCourse(teacherB, "Anna course B2", "en", "en");
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists students and courses with q "anna", and with size 1 and page 1
		Response students = teacher.getWithQuery(STUDENTS, "q", "anna");
		Response courses = teacher.getWithQuery(COURSES, "q", "anna");
		Response studentsPage = teacher.getWithQuery(STUDENTS, "q", "anna", "size", "1", "page", "1");
		Response coursesPage = teacher.getWithQuery(COURSES, "q", "anna", "size", "1", "page", "1");

		// then the first responses have one item each with total 1, the second responses are empty with total 1
		assertItems(students, "items.name", "Anna A");
		assertItems(courses, "items.title", "Anna course A");
		studentsPage.then().statusCode(200).body("items", hasSize(0)).body("total", equalTo(1));
		coursesPage.then().statusCode(200).body("items", hasSize(0)).body("total", equalTo(1));
	}

	private void teacher(String name, int index) {
		createUser("TEACHER", name, "t" + index + "@example.com", "teacher-pass-1", true);
	}

	private static UUID fixedId(int n) {
		return UUID.fromString("00000000-0000-0000-0000-00000000000" + n);
	}

	private static Map<String, String> error(String field, String code) {
		return Map.of("field", field, "code", code);
	}

	private static void assertRejected(Response response, String field, String code) {
		String body = response.asString();
		response.then().statusCode(400)
				.body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(error(field, code))));
		assertEquals(false, body.contains("abc"), body);
	}

	private static void assertNames(Response response, String... names) {
		assertItems(response, "items.name", names);
	}

	private static void assertItems(Response response, String path, String... values) {
		response.then().statusCode(200)
				.body(path, containsInAnyOrder(values))
				.body("total", equalTo(values.length));
	}
}
