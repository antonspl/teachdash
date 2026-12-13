package com.teachdash.homework.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.answers.support.AnswersApiTest.AnswerRow;
import com.teachdash.homework.support.HomeworkApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** homework R2: the teacher edits a homework, changes its items and deletes it. */
class HomeworkEditApiTest extends HomeworkApiTest {

	private static final String ANSWER = "[\"cat\"]";

	@Test
	@DisplayName("[homework/R2-S1] PATCH replaces the three fields, null clears them, and the time of the change is renewed")
	void patchReplacesTheThreeFields() {
		// given teacher A with a student assigned to a course and a homework created at 10:00
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		Instant created = Instant.now(clock);
		UUID homework = createHomework(open.teacher(), open.course(), open.student(), "Неделя 1", "Do it",
				"2026-03-20", "new", created, open.item());
		// and the clock at 11:00
		testClock().advance(Duration.ofHours(1));
		Instant changed = Instant.now(clock);
		TestClient client = loggedInAs("a@example.com");
		String path = homeworkPath(open.course(), open.student(), homework);

		// when teacher A sends the new values and then nulls
		Response first = patchJson(client, path,
				"{\"title\": \"Week 2\", \"instruction\": \"Сделай всё 🙂\", \"dueDate\": \"2026-04-01\"}");
		HomeworkRow afterFirst = readHomework(homework);
		Response second = patchJson(client, path, "{\"title\": null, \"instruction\": null, \"dueDate\": null}");

		// then the first response holds the new values
		first.then().statusCode(200);
		JsonNode one = tree(first);
		assertEquals(HOMEWORK_KEYS, keysOf(one));
		assertEquals("Week 2", one.get("title").asString());
		assertEquals("Сделай всё 🙂", one.get("instruction").asString());
		assertEquals("2026-04-01", one.get("dueDate").asString());
		assertEquals("new", one.get("status").asString());
		assertEquals(1, one.get("items").size());
		assertEquals(open.item().toString(), one.get("items").get(0).get("itemId").asString());
		// and the second all three null
		second.then().statusCode(200);
		JsonNode two = tree(second);
		for (String name : List.of("title", "instruction", "dueDate")) {
			assertTrue(two.get(name).isNull(), name);
		}
		assertEquals("new", two.get("status").asString());
		assertEquals(1, two.get("items").size());
		// and the row has updated_at 11:00 after the first and created_at 10:00 throughout
		assertEquals(changed, afterFirst.updatedAt());
		assertEquals(created, afterFirst.createdAt());
		assertEquals(created, readHomework(homework).createdAt());
		// and the list shows the values as stored
		JsonNode list = tree(client.get(homeworkPath(open.course(), open.student())));
		assertEquals(1, list.size());
		assertTrue(list.get(0).get("title").isNull());
		assertTrue(list.get(0).get("dueDate").isNull());
	}

	@Test
	@DisplayName("[homework/R2-S2] PATCH with a missing or invalid field is 400 and changes nothing")
	void patchWithInvalidFieldIsRefused() {
		// given teacher A with a homework with a title, an instruction and a due date
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		UUID homework = createHomework(open.teacher(), open.course(), open.student(), "Неделя 1", "Do it",
				"2026-03-20", "new", Instant.now(clock), open.item());
		HomeworkRow before = readHomework(homework);
		testClock().advance(Duration.ofHours(1));
		TestClient client = loggedInAs("a@example.com");
		String path = homeworkPath(open.course(), open.student(), homework);

		// when teacher A sends five bodies with a missing or invalid field
		Response noDueDate = patchJson(client, path, "{\"title\": \"A\", \"instruction\": \"B\"}");
		Response noInstruction = patchJson(client, path, "{\"title\": null, \"dueDate\": null}");
		Response badValues = patchJson(client, path,
				"{\"title\": \"  \", \"instruction\": \"\", \"dueDate\": \"2026-02-30\"}");
		Response badTypes = patchJson(client, path, "{\"title\": 1, \"instruction\": [\"a\"], \"dueDate\": true}");
		Response badDate = patchJson(client, path,
				"{\"title\": \"A\", \"instruction\": \"B\", \"dueDate\": \"+2026-03-20\"}");

		// then all five are 400 VALIDATION_FAILED with the errors sorted by field
		assertErrors(noDueDate, List.of(error("dueDate", "REQUIRED")));
		assertErrors(noInstruction, List.of(error("instruction", "REQUIRED")));
		assertErrors(badValues, List.of(error("dueDate", "INVALID_FORMAT"), error("instruction", "REQUIRED"),
				error("title", "REQUIRED")));
		assertErrors(badTypes, List.of(error("dueDate", "INVALID_TYPE"), error("instruction", "INVALID_TYPE"),
				error("title", "INVALID_TYPE")));
		assertErrors(badDate, List.of(error("dueDate", "INVALID_FORMAT")));
		// and the row keeps its values and updated_at
		assertEquals(before, readHomework(homework));
	}

	@Test
	@DisplayName("[homework/R2-S3] PUT adds an item at the end")
	void putAddsAnItemAtTheEnd() {
		// given teacher A with a lesson open for a student holding the items "One", "Two" and "Три"
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID student = assignedStudent(teacher, course, "Anna Smith", "anna@example.com");
		UUID lesson = createLesson(teacher, course, "Greetings", 1);
		createAccess(course, student, lesson);
		UUID part = createPart(teacher, lesson, "Hello", 1);
		UUID one = createGapFillItem(teacher, part, "One", 1, 1, gap("cat"));
		UUID two = createGapFillItem(teacher, part, "Two", 2, 1, gap("cat"));
		UUID three = createGapFillItem(teacher, part, "Три", 3, 1, gap("cat"));
		// and a homework holding "One" at position 1 and "Two" at position 5
		UUID homework = createHomework(teacher, course, student, one);
		addHomeworkItem(homework, two, 5, "todo");
		// and the clock at 12:00
		testClock().advance(Duration.ofHours(2));
		Instant now = Instant.now(clock);
		TestClient client = loggedInAs("a@example.com");

		// when teacher A sends PUT for "Три"
		Response response = client.put(homeworkItemPath(course, student, homework, three));

		// then the response is 200 with the three items in order, the last todo
		response.then().statusCode(200);
		JsonNode items = tree(response).get("items");
		assertEquals(3, items.size());
		assertEquals(List.of("One", "Two", "Три"),
				List.of(items.get(0).get("title").asString(), items.get(1).get("title").asString(),
						items.get(2).get("title").asString()));
		assertEquals("todo", items.get(2).get("state").asString());
		// and the row has position 6 for it and updated_at 12:00
		List<HomeworkItemRow> rows = readHomeworkItems(homework);
		assertEquals(3, rows.size());
		assertEquals(three, rows.get(2).itemId());
		assertEquals(6, rows.get(2).position());
		assertEquals(now, readHomework(homework).updatedAt());
	}

	@Test
	@DisplayName("[homework/R2-S4] PUT of an item already in the homework is 200 and changes nothing, whatever else is wrong with it")
	void putOfAnItemAlreadyInTheHomeworkChangesNothing() {
		// given teacher A with a homework holding a gap-fill item whose lesson has since been closed and a second item
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID student = assignedStudent(teacher, course, "Anna Smith", "anna@example.com");
		UUID closed = createLesson(teacher, course, "Closed", 1);
		UUID open = createLesson(teacher, course, "Open", 2);
		createAccess(course, student, open);
		UUID first = createGapFillItem(teacher, createPart(teacher, closed, "Hello", 1), "First", 1, 1, gap("cat"));
		UUID second = createGapFillItem(teacher, createPart(teacher, open, "Hello", 1), "Second", 1, 1, gap("cat"));
		UUID homework = createHomework(teacher, course, student, first, second);
		HomeworkRow before = readHomework(homework);
		List<HomeworkItemRow> rowsBefore = readHomeworkItems(homework);
		// and the clock at 11:00
		testClock().advance(Duration.ofHours(1));
		TestClient client = loggedInAs("a@example.com");

		// when teacher A sends PUT for the first item
		Response response = client.put(homeworkItemPath(course, student, homework, first));

		// then the response is 200 with the homework as it was
		response.then().statusCode(200);
		JsonNode items = tree(response).get("items");
		assertEquals(2, items.size());
		assertEquals(first.toString(), items.get(0).get("itemId").asString());
		assertEquals(second.toString(), items.get(1).get("itemId").asString());
		// and the rows are unchanged
		assertEquals(rowsBefore, readHomeworkItems(homework));
		assertEquals(before, readHomework(homework));
	}

	@Test
	@DisplayName("[homework/R2-S5] DELETE of an item removes it, and an item not in the homework is 404")
	void deleteOfAnItemRemovesIt() {
		// given teacher A with a lesson open for Anna holding the items "One", "Two" (answered), "Three" and "Four"
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID anna = assignedStudent(teacher, course, "Anna Smith", "anna@example.com");
		UUID boris = assignedStudent(teacher, course, "Boris Ivanov", "boris@example.com");
		UUID lesson = createLesson(teacher, course, "Greetings", 1);
		createAccess(course, anna, lesson);
		createAccess(course, boris, lesson);
		UUID part = createPart(teacher, lesson, "Hello", 1);
		UUID one = createGapFillItem(teacher, part, "One", 1, 1, gap("cat"));
		UUID two = createGapFillItem(teacher, part, "Two", 2, 1, gap("cat"));
		UUID three = createGapFillItem(teacher, part, "Three", 3, 1, gap("cat"));
		UUID four = createGapFillItem(teacher, part, "Four", 4, 1, gap("cat"));
		createAnswer(anna, two, "unchecked", ANSWER);
		AnswerRow answerBefore = readAnswer(anna, two);
		// and a homework holding the first three, a second homework of Anna holding "Four" and one of Boris with "One"
		UUID homework = createHomework(teacher, course, anna, one, two, three);
		UUID other = createHomework(teacher, course, anna, four);
		UUID borisHomework = createHomework(teacher, course, boris, one);
		HomeworkRow otherBefore = readHomework(other);
		HomeworkRow borisBefore = readHomework(borisHomework);
		// and the clock at 12:00
		testClock().advance(Duration.ofHours(2));
		Instant now = Instant.now(clock);
		TestClient client = loggedInAs("a@example.com");

		// when teacher A deletes "Two", again, and "Four" through the first homework
		Response first = client.delete(homeworkItemPath(course, anna, homework, two));
		Response again = client.delete(homeworkItemPath(course, anna, homework, two));
		Response foreign = client.delete(homeworkItemPath(course, anna, homework, four));

		// then the first is 200 with "One" and "Three" in order
		first.then().statusCode(200);
		JsonNode items = tree(first).get("items");
		assertEquals(2, items.size());
		assertEquals(one.toString(), items.get(0).get("itemId").asString());
		assertEquals(three.toString(), items.get(1).get("itemId").asString());
		assertEquals(now, readHomework(homework).updatedAt());
		// and the other two are 404 with no errors property
		assertNotFoundResponse(again);
		assertNotFoundResponse(foreign);
		// and the item "Two" still exists with its answer, the other homework are unchanged
		assertEquals(1, countRows("items where id = '" + two + "'"));
		assertEquals(List.of(answerBefore), readAnswers());
		assertEquals(otherBefore, readHomework(other));
		assertEquals(borisBefore, readHomework(borisHomework));
		assertEquals(List.of(four), homeworkItemIds(other));
		assertEquals(List.of(one), homeworkItemIds(borisHomework));
	}

	@Test
	@DisplayName("[homework/R2-S6] Removing the last item deletes the homework with 204 and keeps the answer")
	void removingTheLastItemDeletesTheHomework() {
		// given teacher A with a homework holding one answered item, and a second homework of the same student
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		UUID extra = createGapFillItem(open.teacher(), open.part(), "Extra", 2, 1, gap("cat"));
		createAnswer(open.student(), open.item(), "unchecked", ANSWER);
		AnswerRow answerBefore = readAnswer(open.student(), open.item());
		UUID homework = createHomework(open.teacher(), open.course(), open.student(), open.item());
		UUID second = createHomework(open.teacher(), open.course(), open.student(), extra);
		HomeworkRow secondBefore = readHomework(second);
		TestClient client = loggedInAs("a@example.com");

		// when teacher A deletes the item from the homework and then reads the homework
		Response delete = client.delete(homeworkItemPath(open.course(), open.student(), homework, open.item()));
		Response read = client.get(homeworkPath(open.course(), open.student(), homework));

		// then the delete is 204 with no body and the rows of that homework are gone
		delete.then().statusCode(204);
		assertEquals("", delete.asString());
		assertNull(readHomework(homework));
		assertEquals(List.of(), readHomeworkItems(homework));
		// and the read is 404
		assertNotFoundResponse(read);
		// and the item and its answer are unchanged and the second homework is unchanged
		assertEquals(1, countRows("items where id = '" + open.item() + "'"));
		assertEquals(List.of(answerBefore), readAnswers());
		assertEquals(secondBefore, readHomework(second));
		assertEquals(List.of(extra), homeworkItemIds(second));
	}

	@Test
	@DisplayName("[homework/R2-S7] DELETE of a homework is 204, removes only it, and keeps items and answers")
	void deleteOfAHomeworkRemovesOnlyIt() {
		// given teacher A with two homework, the first holding two answered items, and one of another student
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		UUID item2 = createGapFillItem(open.teacher(), open.part(), "Two", 2, 1, gap("cat"));
		UUID boris = anotherOpenStudent(open, "Boris Ivanov", "boris@example.com");
		createAnswer(open.student(), open.item(), "unchecked", ANSWER);
		createAnswer(open.student(), item2, "unchecked", ANSWER);
		UUID first = createHomework(open.teacher(), open.course(), open.student(), open.item(), item2);
		UUID second = createHomework(open.teacher(), open.course(), open.student(), item2);
		UUID borisHomework = createHomework(open.teacher(), open.course(), boris, open.item(), item2);
		HomeworkRow secondBefore = readHomework(second);
		HomeworkRow borisBefore = readHomework(borisHomework);
		TestClient client = loggedInAs("a@example.com");
		String path = homeworkPath(open.course(), open.student(), first);

		// when teacher A deletes the first homework and then again
		Response delete = client.delete(path);
		Response again = client.delete(path);

		// then the first is 204 with no body and the second is 404
		delete.then().statusCode(204);
		assertEquals("", delete.asString());
		assertNotFoundResponse(again);
		// and the first homework and its item rows are gone
		assertNull(readHomework(first));
		assertEquals(List.of(), readHomeworkItems(first));
		// and the items and their answers exist, and the other two homework are unchanged
		assertEquals(2, countRows("items"));
		assertEquals(2, countAnswers());
		assertEquals(secondBefore, readHomework(second));
		assertEquals(borisBefore, readHomework(borisHomework));
		assertEquals(List.of(item2), homeworkItemIds(second));
		assertEquals(List.of(open.item(), item2), homeworkItemIds(borisHomework));
	}

	@Test
	@DisplayName("[homework/R2-S8] Deleting an item removes it from every homework and deletes a homework left empty")
	void deletingAnItemRemovesItFromEveryHomework() {
		// given teacher A with Anna and Boris and a lesson open for both holding the items "One" and "Two"
		Open open = openGapFill("Anna", "anna@example.com", gap("cat"));
		UUID two = createGapFillItem(open.teacher(), open.part(), "Two", 2, 1, gap("cat"));
		UUID boris = anotherOpenStudent(open, "Boris", "boris@example.com");
		// and a homework of Anna holding both, one of Boris holding only "One", and an answered "One" for both
		UUID annaHomework = createHomework(open.teacher(), open.course(), open.student(), open.item(), two);
		UUID borisHomework = createHomework(open.teacher(), open.course(), boris, open.item());
		createAnswer(open.student(), open.item(), "unchecked", ANSWER);
		createAnswer(boris, open.item(), "unchecked", ANSWER);
		TestClient client = loggedInAs("a@example.com");

		// when teacher A deletes the item "One" from its part
		Response response = client.delete(itemUrl(open.course(), open.lesson(), open.part(), open.item()));

		// then the deletion succeeds
		succeeds(response);
		// and Anna's homework exists with "Two" only
		assertEquals(List.of(two), homeworkItemIds(annaHomework));
		// and Boris's homework and its item rows are gone
		assertNull(readHomework(borisHomework));
		assertEquals(List.of(), readHomeworkItems(borisHomework));
		// and the answers of "One" are gone with the item
		assertEquals(0, countAnswers());
	}

	@Test
	@DisplayName("[homework/R2-S9] Deleting a part deletes the homework that held only its items")
	void deletingAPartDeletesTheHomeworkThatHeldOnlyItsItems() {
		// given teacher A with a lesson open for a student with the parts "Warm-up" ("One", "Two") and "Reading" ("Three")
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID anna = assignedStudent(teacher, course, "Anna", "anna@example.com");
		UUID boris = assignedStudent(teacher, course, "Boris", "boris@example.com");
		UUID lesson = createLesson(teacher, course, "Greetings", 1);
		createAccess(course, anna, lesson);
		createAccess(course, boris, lesson);
		UUID warmUp = createPart(teacher, lesson, "Warm-up", 1);
		UUID reading = createPart(teacher, lesson, "Reading", 2);
		UUID one = createGapFillItem(teacher, warmUp, "One", 1, 1, gap("cat"));
		UUID two = createGapFillItem(teacher, warmUp, "Two", 2, 1, gap("cat"));
		UUID three = createGapFillItem(teacher, reading, "Three", 1, 1, gap("cat"));
		createAnswer(anna, three, "unchecked", ANSWER);
		// and a homework holding "One" and "Two", one holding "Two" and "Three", and one of Boris holding only "One"
		UUID onlyWarmUp = createHomework(teacher, course, anna, one, two);
		UUID mixed = createHomework(teacher, course, anna, two, three);
		UUID borisHomework = createHomework(teacher, course, boris, one);
		TestClient client = loggedInAs("a@example.com");

		// when teacher A deletes the part "Warm-up"
		Response response = client.delete("/api/teacher/courses/" + course + "/lessons/" + lesson + "/parts/" + warmUp);

		// then the part is deleted
		succeeds(response);
		assertEquals(0, countRows("parts where id = '" + warmUp + "'"));
		// and the first homework and the other student's are gone with their item rows
		assertNull(readHomework(onlyWarmUp));
		assertNull(readHomework(borisHomework));
		assertEquals(List.of(), readHomeworkItems(onlyWarmUp));
		assertEquals(List.of(), readHomeworkItems(borisHomework));
		// and the second homework holds "Three" only, and "Three" and its answer are unchanged
		assertEquals(List.of(three), homeworkItemIds(mixed));
		assertEquals(1, countRows("items where id = '" + three + "'"));
		assertEquals(1, countAnswers());
	}

	@Test
	@DisplayName("[homework/R2-S10] Ending the assignment, deleting the course, removing the student or deactivating the teacher deletes the student's homework")
	void endingTheEnrolmentDeletesTheStudentsHomework() {
		// given teacher A with Anna and Борис, each assigned to a course with a lesson open holding an answered item
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course1 = createCourse(teacherA, "English B1", "en", "en");
		UUID anna = assignedStudent(teacherA, course1, "Anna", "anna@example.com");
		UUID boris = assignedStudent(teacherA, course1, "Борис", "boris@example.com");
		UUID item1 = openItem(teacherA, course1, anna, boris);
		// and Anna also assigned to a second course of teacher A with a homework there
		UUID course2 = createCourse(teacherA, "Second", "en", "en");
		assignCourse(course2, anna);
		UUID item2 = openItem(teacherA, course2, anna);
		// and teacher B with Вера assigned to a course the same way
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID course3 = createCourse(teacherB, "German A1", "en", "de");
		UUID vera = assignedStudent(teacherB, course3, "Вера", "vera@example.com");
		UUID item3 = openItem(teacherB, course3, vera);
		createAnswer(anna, item1, "unchecked", ANSWER);
		createAnswer(boris, item1, "unchecked", ANSWER);
		createAnswer(anna, item2, "unchecked", ANSWER);
		createAnswer(vera, item3, "unchecked", ANSWER);
		UUID annaFirst = createHomework(teacherA, course1, anna, item1);
		UUID borisHomework = createHomework(teacherA, course1, boris, item1);
		UUID annaSecond = createHomework(teacherA, course2, anna, item2);
		UUID veraHomework = createHomework(teacherB, course3, vera, item3);
		TestClient client = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();

		// when teacher A removes Anna's assignment to the first course
		succeeds(client.delete("/api/teacher/courses/" + course1 + "/students/" + anna));

		// then Anna's homework there is gone with its rows and the others exist
		assertNull(readHomework(annaFirst));
		assertEquals(List.of(), readHomeworkItems(annaFirst));
		assertEquals(List.of(item2), homeworkItemIds(annaSecond));
		assertEquals(List.of(item1), homeworkItemIds(borisHomework));
		assertEquals(List.of(item3), homeworkItemIds(veraHomework));
		assertEquals(3, countRows("items"));
		// and only Anna's answer in that course is gone, with the assignment
		assertEquals(Set.of(answerKey(boris, item1), answerKey(anna, item2), answerKey(vera, item3)), answerKeys());

		// when teacher A deletes Anna's second course
		succeeds(client.delete("/api/teacher/courses/" + course2));

		// then Anna's homework in it is gone and the others exist
		assertNull(readHomework(annaSecond));
		assertEquals(List.of(), readHomeworkItems(annaSecond));
		assertEquals(List.of(item1), homeworkItemIds(borisHomework));
		assertEquals(List.of(item3), homeworkItemIds(veraHomework));
		// and Anna's answer in it is gone with the course and items, the other two answers exist
		assertEquals(Set.of(answerKey(boris, item1), answerKey(vera, item3)), answerKeys());

		// when teacher A removes Борис from their students
		succeeds(client.delete("/api/teacher/students/" + boris));

		// then Борис's homework is gone and Вера's exists
		assertNull(readHomework(borisHomework));
		assertEquals(List.of(), readHomeworkItems(borisHomework));
		assertEquals(List.of(item3), homeworkItemIds(veraHomework));
		// and Борис's answer is gone with his assignment, Вера's exists
		assertEquals(Set.of(answerKey(vera, item3)), answerKeys());

		// when the admin deactivates teacher B
		succeeds(admin.post("/api/admin/teachers/" + teacherB + "/deactivate"));

		// then Вера's homework and its item rows are gone and no homework is left
		assertNull(readHomework(veraHomework));
		assertEquals(List.of(), readHomeworkItems(veraHomework));
		assertEquals(0, countHomework());
		assertEquals(0, countHomeworkItems());
		// and Вера's answer is gone with her assignment
		assertEquals(0, countAnswers());
		// and the items of the surviving courses exist
		assertEquals(1, countRows("items where id = '" + item1 + "'"));
		assertEquals(1, countRows("items where id = '" + item3 + "'"));
	}

	/** A lesson in the course open for the students holding one gap-fill item. */
	private UUID openItem(UUID teacher, UUID course, UUID... students) {
		UUID lesson = createLesson(teacher, course, "Lesson", 1);
		for (UUID student : students) {
			createAccess(course, student, lesson);
		}
		return createGapFillItem(teacher, createPart(teacher, lesson, "Part", 1), "Item", 1, 1, gap("cat"));
	}
}
