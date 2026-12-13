package com.teachdash.answers.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.answers.support.AnswerReviewApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** answers R17 and R18: the teacher and the student read the progress of one course. */
class ProgressApiTest extends AnswerReviewApiTest {

	private static final Set<String> COUNTS = Set.of("answerable", "correct", "wrong", "unchecked", "unanswered");

	private static final Set<String> HEADER = Set.of("lessonId", "title", "position", "open");

	private static final Set<String> OPEN_LESSON = union(HEADER, COUNTS);

	private static final String FREE_TEXT = "{\"prompt\":\"Write\",\"minLength\":1,\"maxLength\":100}";

	private static final String NUMERIC = allTypePayloads().get("numeric");

	private static final String THEORY = "{\"text\":\"Rule text\"}";

	private static final String LINK = allTypePayloads().get("link");

	private static final String TEXT_ANSWER = "\"My answer\"";

	private static final String A_EMAIL = "a@example.com";

	private static final String B_EMAIL = "b@example.com";

	private static Set<String> union(Set<String> first, Set<String> second) {
		Set<String> all = new HashSet<>(first);
		all.addAll(second);
		return all;
	}

	private static String teacherPath(Object course, Object student) {
		return "/api/teacher/courses/" + course + "/students/" + student + "/progress";
	}

	private static String studentPath(Object course) {
		return "/api/student/courses/" + course + "/progress";
	}

	private static Response teacherProgress(TestClient client, Object course, Object student) {
		return client.get(teacherPath(course, student));
	}

	private static Response studentProgress(TestClient client, Object course) {
		return client.get(studentPath(course));
	}

	private static JsonNode ok(Response response) {
		response.then().statusCode(200).header("Cache-Control", containsString("no-store"));
		return tree(response);
	}

	/** The five counts of a lesson or of the total, in the order answerable, correct, wrong, unchecked, unanswered. */
	private static void assertCounts(JsonNode node, int answerable, int correct, int wrong, int unchecked,
			int unanswered) {
		assertEquals(answerable, node.get("answerable").asInt(), "answerable of " + node);
		assertEquals(correct, node.get("correct").asInt(), "correct of " + node);
		assertEquals(wrong, node.get("wrong").asInt(), "wrong of " + node);
		assertEquals(unchecked, node.get("unchecked").asInt(), "unchecked of " + node);
		assertEquals(unanswered, node.get("unanswered").asInt(), "unanswered of " + node);
	}

	private static void assertTotal(JsonNode body, int answerable, int correct, int wrong, int unchecked,
			int unanswered) {
		assertEquals(Set.of("lessons", "total"), names(body));
		assertEquals(COUNTS, names(body.get("total")));
		assertCounts(body.get("total"), answerable, correct, wrong, unchecked, unanswered);
	}

	private static void assertOpenLesson(JsonNode lesson, String title, int position, boolean open, int answerable,
			int correct, int wrong, int unchecked, int unanswered) {
		assertEquals(OPEN_LESSON, names(lesson));
		assertEquals(title, lesson.get("title").asString());
		assertEquals(position, lesson.get("position").asInt());
		assertEquals(open, lesson.get("open").asBoolean());
		assertCounts(lesson, answerable, correct, wrong, unchecked, unanswered);
	}

	private static void assertClosedLesson(JsonNode lesson, String title, int position) {
		assertEquals(HEADER, names(lesson));
		assertEquals(title, lesson.get("title").asString());
		assertEquals(position, lesson.get("position").asInt());
		assertFalse(lesson.get("open").asBoolean());
	}

	private static void assertAbsent(Response response, String... values) {
		for (String value : values) {
			response.then().body(not(containsString(value)));
		}
	}

	/** 404 NOT_FOUND, no errors, no-store, and no title or count in the body. */
	private static void assertHiddenWithoutData(Response response) {
		assertHidden(response);
		assertAbsent(response, "English", "Грамматика", "Greetings", "answerable", "unanswered", "lessons", "total");
	}

	private static void assertAllEqualHidden(List<Response> responses) {
		JsonNode first = bodyOf(responses.get(0));
		for (Response response : responses) {
			assertHiddenWithoutData(response);
			assertEquals(first, bodyOf(response));
		}
	}

	private UUID gapItem(UUID teacher, UUID part, String title, int position, String answer) {
		return createGapFillItem(teacher, part, title, position, 1, gap(answer));
	}

	private void answerCorrect(UUID student, UUID item) {
		createAnswer(student, item, "correct", "[\"x\"]");
	}

	private void answerWrong(UUID student, UUID item) {
		createAnswer(student, item, "wrong", "[\"x\"]");
	}

	private void answerUnchecked(UUID student, UUID item) {
		createAnswer(student, item, "unchecked", TEXT_ANSWER);
	}

	/** The verdict through the existing endpoint. */
	private static void putVerdict(TestClient teacher, UUID course, UUID student, UUID lesson, UUID item,
			String result, String submittedAt) {
		succeeds(teacher.put(verdictPath(course, student, lesson, item), verdictBody(result, submittedAt)));
	}

	/** Teacher A (a@example.com) with "English B1" (en, en), "Anna Smith" assigned, and a lesson open for her. */
	private record Setup(
			UUID teacher,
			UUID course,
			UUID student,
			UUID lesson,
			UUID part) {
	}

	private Setup englishWithLesson(String lessonTitle, boolean open) {
		UUID teacher = createTeacher(A_EMAIL, TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID student = assignedStudent(teacher, course, "Anna Smith", "anna@example.com");
		UUID lesson = createLesson(teacher, course, lessonTitle, 1);
		UUID part = createPart(teacher, lesson, "Part", 1);
		if (open) {
			createAccess(course, student, lesson);
		}
		return new Setup(teacher, course, student, lesson, part);
	}

	@Test
	@DisplayName("[answers/R17-S1] An English course gives the counts of every result kind, with the exact properties")
	void teacherReadsEnglishCounts() {
		// given teacher A, "English B1", Anna assigned, the lesson "Greetings" open for her with five answerable items and a theory item
		Setup s = englishWithLesson("Greetings", true);
		UUID warmUp = createPart(s.teacher(), s.lesson(), "Warm-up", 2);
		UUID cats = gapItem(s.teacher(), warmUp, "Cats", 1, "cat");
		UUID dogs = gapItem(s.teacher(), warmUp, "Dogs", 2, "dog");
		UUID essay = createItem(s.teacher(), warmUp, "free-text", FREE_TEXT, 3, "Essay");
		UUID letter = createItem(s.teacher(), warmUp, "free-text", FREE_TEXT, 4, "Letter");
		createItem(s.teacher(), warmUp, "numeric", NUMERIC, 5, "Age");
		UUID notes = createPart(s.teacher(), s.lesson(), "Notes", 3);
		createItem(s.teacher(), notes, "theory", THEORY, 1, "Rule");
		answerCorrect(s.student(), cats);
		answerWrong(s.student(), dogs);
		answerUnchecked(s.student(), essay);
		answerUnchecked(s.student(), letter);
		TestClient teacher = loggedInAs(A_EMAIL);
		putVerdict(teacher, s.course(), s.student(), s.lesson(), letter, "correct", submittedAtOf(s.student(), letter));

		// when teacher A reads Anna's progress of "English B1"
		JsonNode body = ok(teacherProgress(teacher, s.course(), s.student()));

		// then one lesson with the exact properties and the counts, and a total of the same counts
		assertTotal(body, 5, 2, 1, 1, 1);
		assertEquals(1, body.get("lessons").size());
		JsonNode lesson = body.get("lessons").get(0);
		assertEquals(s.lesson().toString(), lesson.get("lessonId").asString());
		assertOpenLesson(lesson, "Greetings", 1, true, 5, 2, 1, 1, 1);
	}

	@Test
	@DisplayName("[answers/R17-S2] A Russian course gives the Russian titles unchanged, in position order")
	void teacherReadsRussianCourseInPositionOrder() {
		// given teacher A, the course "Литература 9 класс" (ru), "Анна Иванова" assigned, "Лес" and "Дом" with "Дом" moved to position 1
		UUID teacher = createTeacher(A_EMAIL, TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID student = assignedStudent(teacher, course, "Анна Иванова", "anna@example.com");
		UUID forest = createLesson(teacher, course, "Лес", 1);
		UUID house = createLesson(teacher, course, "Дом", 2);
		gapItem(teacher, createPart(teacher, forest, "Часть", 1), "Сосна", 1, "сосна");
		UUID houseItem = gapItem(teacher, createPart(teacher, house, "Часть", 1), "Окно", 1, "окно");
		createAccess(course, student, forest);
		createAccess(course, student, house);
		answerCorrect(student, houseItem);
		TestClient client = loggedInAs(A_EMAIL);
		succeeds(client.patch("/api/teacher/courses/" + course + "/lessons/" + house + "/position", positionBody(1)));

		// when teacher A reads her progress of the course
		JsonNode body = ok(teacherProgress(client, course, student));

		// then "Дом" then "Лес" with their titles and counts, and the total
		assertTotal(body, 2, 1, 0, 0, 1);
		assertEquals(2, body.get("lessons").size());
		assertOpenLesson(body.get("lessons").get(0), "Дом", 1, true, 1, 1, 0, 0, 0);
		assertOpenLesson(body.get("lessons").get(1), "Лес", 2, true, 1, 0, 0, 0, 1);
	}

	@Test
	@DisplayName("[answers/R17-S3] An item that cannot be answered is not counted, and a lesson with none gives zeros")
	void teacherReadsZerosForLessonsWithNothingToAnswer() {
		// given lessons "Theory" (theory and link items), "Empty" (no parts) and "Quiz" (a correct gap-fill and a theory item)
		Setup s = englishWithLesson("Theory", true);
		createItem(s.teacher(), s.part(), "theory", THEORY, 1, "Rule");
		createItem(s.teacher(), s.part(), "link", LINK, 2, "Page");
		UUID empty = createLesson(s.teacher(), s.course(), "Empty", 2);
		UUID quiz = createLesson(s.teacher(), s.course(), "Quiz", 3);
		UUID quizPart = createPart(s.teacher(), quiz, "Part", 1);
		UUID cats = gapItem(s.teacher(), quizPart, "Cats", 1, "cat");
		createItem(s.teacher(), quizPart, "theory", THEORY, 2, "Rule");
		createAccess(s.course(), s.student(), empty);
		createAccess(s.course(), s.student(), quiz);
		answerCorrect(s.student(), cats);

		// when teacher A reads the student's progress of the course
		JsonNode body = ok(teacherProgress(loggedInAs(A_EMAIL), s.course(), s.student()));

		// then "Theory" and "Empty" are all zeros, "Quiz" has one correct, and the total is 1, 1, 0, 0, 0
		assertEquals(3, body.get("lessons").size());
		assertOpenLesson(body.get("lessons").get(0), "Theory", 1, true, 0, 0, 0, 0, 0);
		assertOpenLesson(body.get("lessons").get(1), "Empty", 2, true, 0, 0, 0, 0, 0);
		assertOpenLesson(body.get("lessons").get(2), "Quiz", 3, true, 1, 1, 0, 0, 0);
		assertTotal(body, 1, 1, 0, 0, 0);
	}

	@Test
	@DisplayName("[answers/R17-S4] A closed lesson is listed with its counts and counted in the total")
	void teacherReadsClosedLessonWithCounts() {
		// given "Open one" open and "Closed one" closed, each with a gap-fill item answered correctly
		Setup s = englishWithLesson("Open one", true);
		UUID closed = createLesson(s.teacher(), s.course(), "Closed one", 2);
		UUID openItem = gapItem(s.teacher(), s.part(), "Cats", 1, "cat");
		UUID closedItem = gapItem(s.teacher(), createPart(s.teacher(), closed, "Part", 1), "Dogs", 1, "dog");
		answerCorrect(s.student(), openItem);
		answerCorrect(s.student(), closedItem);

		// when teacher A reads the student's progress of the course
		JsonNode body = ok(teacherProgress(loggedInAs(A_EMAIL), s.course(), s.student()));

		// then both lessons have their counts, "Closed one" with open false, and the total counts both
		assertEquals(2, body.get("lessons").size());
		assertOpenLesson(body.get("lessons").get(0), "Open one", 1, true, 1, 1, 0, 0, 0);
		assertOpenLesson(body.get("lessons").get(1), "Closed one", 2, false, 1, 1, 0, 0, 0);
		assertTotal(body, 2, 2, 0, 0, 0);
	}

	@Test
	@DisplayName("[answers/R17-S5] A verdict moves an answer between the counts, and taking it back moves it back")
	void verdictMovesAnswerBetweenCounts() {
		// given a lesson open for the student with the free-text items "Essay" and "Letter", both answered and waiting
		Setup s = englishWithLesson("Greetings", true);
		UUID essay = createItem(s.teacher(), s.part(), "free-text", FREE_TEXT, 1, "Essay");
		UUID letter = createItem(s.teacher(), s.part(), "free-text", FREE_TEXT, 2, "Letter");
		answerUnchecked(s.student(), essay);
		answerUnchecked(s.student(), letter);
		TestClient teacher = loggedInAs(A_EMAIL);

		// when teacher A reads, sets the verdict wrong on "Essay" and reads, then takes it back and reads
		JsonNode first = ok(teacherProgress(teacher, s.course(), s.student()));
		putVerdict(teacher, s.course(), s.student(), s.lesson(), essay, "wrong", submittedAtOf(s.student(), essay));
		JsonNode second = ok(teacherProgress(teacher, s.course(), s.student()));
		succeeds(teacher.delete(verdictPath(s.course(), s.student(), s.lesson(), essay)));
		JsonNode third = ok(teacherProgress(teacher, s.course(), s.student()));

		// then the counts move and move back, the lesson and the total agreeing each time
		assertOpenLesson(first.get("lessons").get(0), "Greetings", 1, true, 2, 0, 0, 2, 0);
		assertTotal(first, 2, 0, 0, 2, 0);
		assertOpenLesson(second.get("lessons").get(0), "Greetings", 1, true, 2, 0, 1, 1, 0);
		assertTotal(second, 2, 0, 1, 1, 0);
		assertOpenLesson(third.get("lessons").get(0), "Greetings", 1, true, 2, 0, 0, 2, 0);
		assertTotal(third, 2, 0, 0, 2, 0);
	}

	@Test
	@DisplayName("[answers/R17-S6] A stored result is not re-checked after an item edit, and a removed item is not counted")
	void editedItemKeepsResultAndRemovedItemIsNotCounted() {
		// given "Cats" (gap "cat") and "Dogs" answered correctly, then "Cats" edited to the gap "lion" and "Dogs" deleted
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		UUID dogs = gapItem(open.teacher(), open.part(), "Dogs", 2, "dog");
		answerCorrect(open.student(), open.item());
		answerCorrect(open.student(), dogs);
		TestClient teacher = loggedInAs(A_EMAIL);
		succeeds(editGapFill(teacher, open, 1, gap("lion")));
		succeeds(teacher.delete(itemUrl(open.course(), open.lesson(), open.part(), dogs)));

		// when teacher A reads the student's progress of the course
		JsonNode body = ok(teacherProgress(teacher, open.course(), open.student()));

		// then the lesson has one answerable item, still correct, equal to the total
		assertOpenLesson(body.get("lessons").get(0), "Greetings", 1, true, 1, 1, 0, 0, 0);
		assertTotal(body, 1, 1, 0, 0, 0);
	}

	@Test
	@DisplayName("[answers/R17-S7] Only this student's answers are counted, and a course with no lessons gives zeros")
	void teacherReadsOnlyThisStudentsAnswers() {
		// given Anna and "Борис" assigned to "English B1" with two gap-fill items answered by "Борис" only, and an empty assigned course
		Open open = openGapFill("Anna", "anna@example.com", gap("cat"));
		UUID dogs = gapItem(open.teacher(), open.part(), "Dogs", 2, "dog");
		UUID boris = anotherOpenStudent(open, "Борис", "boris@example.com");
		answerCorrect(boris, open.item());
		answerCorrect(boris, dogs);
		UUID emptyCourse = createCourse(open.teacher(), "Empty course", "en", "en");
		assignCourse(emptyCourse, open.student());
		TestClient teacher = loggedInAs(A_EMAIL);

		// when teacher A reads the progress of Anna and of "Борис" for "English B1" and of Anna for "Empty course"
		JsonNode anna = ok(teacherProgress(teacher, open.course(), open.student()));
		JsonNode borisBody = ok(teacherProgress(teacher, open.course(), boris));
		JsonNode empty = ok(teacherProgress(teacher, emptyCourse, open.student()));

		// then Anna has nothing answered, "Борис" has both correct, and the empty course has no lessons and zeros
		assertOpenLesson(anna.get("lessons").get(0), "Greetings", 1, true, 2, 0, 0, 0, 2);
		assertTotal(anna, 2, 0, 0, 0, 2);
		assertOpenLesson(borisBody.get("lessons").get(0), "Greetings", 1, true, 2, 2, 0, 0, 0);
		assertTotal(borisBody, 2, 2, 0, 0, 0);
		assertEquals(0, empty.get("lessons").size());
		assertTotal(empty, 0, 0, 0, 0, 0);
	}

	@Test
	@DisplayName("[answers/R17-S8] Another teacher's course and student, an unassigned student and unknown ids are one 404")
	void teacherSeesOneNotFoundForEveryOtherCase() {
		// given teacher A with Anna and "Вера", "English B1" (Anna) and "English B2" (Anna, "Вера"), and teacher B with "Грамматика" and "Борис"
		UUID a = createTeacher(A_EMAIL, TEACHER_PASSWORD);
		UUID b = createTeacher(B_EMAIL, TEACHER_PASSWORD);
		UUID b1 = createCourse(a, "English B1", "en", "en");
		UUID b2 = createCourse(a, "English B2", "en", "en");
		UUID grammar = createCourse(b, "Грамматика", "ru", null);
		UUID anna = assignedStudent(a, b1, "Anna", "anna@example.com");
		assignCourse(b2, anna);
		UUID vera = assignedStudent(a, b2, "Вера", "vera@example.com");
		UUID boris = assignedStudent(b, grammar, "Борис", "boris@example.com");
		createLesson(a, b1, "Greetings", 1);
		UUID unknown = UUID.randomUUID();
		TestClient teacherA = loggedInAs(A_EMAIL);
		TestClient teacherB = loggedInAs(B_EMAIL);

		// when teacher A reads other cases, and teacher B reads Anna through A's course
		List<Response> responses = new ArrayList<>();
		responses.add(teacherProgress(teacherA, grammar, anna));
		responses.add(teacherProgress(teacherA, grammar, boris));
		responses.add(teacherProgress(teacherA, b1, boris));
		responses.add(teacherProgress(teacherA, b1, vera));
		responses.add(teacherProgress(teacherA, unknown, unknown));
		responses.add(teacherProgress(teacherA, unknown, anna));
		responses.add(teacherProgress(teacherA, b1, unknown));
		responses.add(teacherProgress(teacherA, "abc", anna));
		responses.add(teacherProgress(teacherA, b1, "abc"));
		responses.add(teacherProgress(teacherA, "123", anna));
		responses.add(teacherProgress(teacherA, b1, "123"));
		responses.add(teacherProgress(teacherB, b1, anna));

		// then every response is the same 404 with no title or count
		assertAllEqualHidden(responses);
	}

	@Test
	@DisplayName("[answers/R17-S9] A removed student is not found, and a deactivated teacher is unauthenticated")
	void removedStudentIsNotFoundAndDeactivatedTeacherIsUnauthenticated() {
		// given teachers A and B, each with a student assigned to a course and a valid session
		UUID a = createTeacher(A_EMAIL, TEACHER_PASSWORD);
		UUID b = createTeacher(B_EMAIL, TEACHER_PASSWORD);
		UUID courseA = createCourse(a, "English B1", "en", "en");
		UUID courseB = createCourse(b, "Грамматика", "ru", null);
		UUID annaId = assignedStudent(a, courseA, "Anna", "anna@example.com");
		UUID borisId = assignedStudent(b, courseB, "Борис", "boris@example.com");
		TestClient teacherA = loggedInAs(A_EMAIL);
		TestClient teacherB = loggedInAs(B_EMAIL);
		TestClient admin = loggedInAdmin();

		// when teacher A removes the student, the admin deactivates teacher B, and each reads their student's progress
		teacherA.delete("/api/teacher/students/" + annaId).then().statusCode(204);
		admin.post("/api/admin/teachers/" + b + "/deactivate").then().statusCode(204);
		Response fromA = teacherProgress(teacherA, courseA, annaId);
		Response fromB = teacherProgress(teacherB, courseB, borisId);

		// then teacher B gets the 401 and teacher A the 404
		assertUnauthenticated(fromB);
		assertHiddenWithoutData(fromA);
	}

	@Test
	@DisplayName("[answers/R17-S10] A student, an admin and a visitor are refused before the lookup")
	void studentAdminAndVisitorAreRefusedOnTeacherEndpoint() {
		// given teacher A with a student assigned to a course, an admin, and a client with no session
		Setup s = englishWithLesson("Greetings", true);
		gapItem(s.teacher(), s.part(), "Cats", 1, "cat");
		TestClient student = loggedInAs("anna@example.com");
		TestClient admin = loggedInAdmin();
		TestClient visitor = newClient();
		UUID unknown = UUID.randomUUID();

		// when they read the progress through the teacher endpoint, and the student and the admin for an unknown course id
		Response byStudent = teacherProgress(student, s.course(), s.student());
		Response byAdmin = teacherProgress(admin, s.course(), s.student());
		Response byVisitor = teacherProgress(visitor, s.course(), s.student());
		Response studentUnknown = teacherProgress(student, unknown, s.student());
		Response adminUnknown = teacherProgress(admin, unknown, s.student());

		// then 403 for the student and the admin, 401 for the client, and no title or count
		for (Response refused : List.of(byStudent, byAdmin, studentUnknown, adminUnknown)) {
			assertForbidden(refused);
		}
		assertUnauthenticated(byVisitor);
		for (Response response : List.of(byStudent, byAdmin, byVisitor, studentUnknown, adminUnknown)) {
			assertAbsent(response, "Greetings", "English", "answerable", "unanswered");
		}
	}

	@Test
	@DisplayName("[answers/R18-S1] An English course gives the counts of the open lessons and no counts for a closed one")
	void studentReadsEnglishCountsAndClosedLesson() {
		// given Anna with "Greetings" open (four answerable items and a theory item, three answered) and "Food" closed with one gap-fill item
		Setup s = englishWithLesson("Greetings", true);
		UUID cats = gapItem(s.teacher(), s.part(), "Cats", 1, "cat");
		UUID dogs = gapItem(s.teacher(), s.part(), "Dogs", 2, "dog");
		UUID essay = createItem(s.teacher(), s.part(), "free-text", FREE_TEXT, 3, "Essay");
		createItem(s.teacher(), s.part(), "numeric", NUMERIC, 4, "Age");
		createItem(s.teacher(), s.part(), "theory", THEORY, 5, "Rule");
		UUID food = createLesson(s.teacher(), s.course(), "Food", 2);
		gapItem(s.teacher(), createPart(s.teacher(), food, "Part", 1), "Bread", 1, "bread");
		answerCorrect(s.student(), cats);
		answerWrong(s.student(), dogs);
		answerUnchecked(s.student(), essay);

		// when Anna reads her progress of "English B1"
		JsonNode body = ok(studentProgress(loggedInAs("anna@example.com"), s.course()));

		// then "Greetings" has the counts, "Food" none, and the total is of the open lesson
		assertTotal(body, 4, 1, 1, 1, 1);
		assertEquals(2, body.get("lessons").size());
		JsonNode greetings = body.get("lessons").get(0);
		assertEquals(s.lesson().toString(), greetings.get("lessonId").asString());
		assertOpenLesson(greetings, "Greetings", 1, true, 4, 1, 1, 1, 1);
		assertEquals(food.toString(), body.get("lessons").get(1).get("lessonId").asString());
		assertClosedLesson(body.get("lessons").get(1), "Food", 2);
	}

	@Test
	@DisplayName("[answers/R18-S2] A Russian course gives the Russian titles unchanged, in position order")
	void studentReadsRussianCourseInPositionOrder() {
		// given "Анна Иванова" assigned to "Литература 9 класс" (ru), "Дом" moved to position 1, both open, "Дом" answered wrongly
		UUID teacher = createTeacher(A_EMAIL, TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID student = assignedStudent(teacher, course, "Анна Иванова", "anna@example.com");
		UUID forest = createLesson(teacher, course, "Лес", 1);
		UUID house = createLesson(teacher, course, "Дом", 2);
		gapItem(teacher, createPart(teacher, forest, "Часть", 1), "Сосна", 1, "сосна");
		UUID houseItem = gapItem(teacher, createPart(teacher, house, "Часть", 1), "Окно", 1, "окно");
		createAccess(course, student, forest);
		createAccess(course, student, house);
		answerWrong(student, houseItem);
		succeeds(loggedInAs(A_EMAIL).patch("/api/teacher/courses/" + course + "/lessons/" + house + "/position",
				positionBody(1)));

		// when she reads her progress of the course
		JsonNode body = ok(studentProgress(loggedInAs("anna@example.com"), course));

		// then "Дом" then "Лес" with their titles and counts, and the total
		assertTotal(body, 2, 0, 1, 0, 1);
		assertEquals(2, body.get("lessons").size());
		assertOpenLesson(body.get("lessons").get(0), "Дом", 1, true, 1, 0, 1, 0, 0);
		assertOpenLesson(body.get("lessons").get(1), "Лес", 2, true, 1, 0, 0, 0, 1);
	}

	@Test
	@DisplayName("[answers/R18-S3] A lesson closed after the student answered it has no counts and is not in the total, and opening it brings them back")
	void closedLessonHasNoCountsAndOpeningBringsThemBack() {
		// given "One" and "Two" open for the student, each with a correct gap-fill answer
		Setup s = englishWithLesson("One", true);
		UUID two = createLesson(s.teacher(), s.course(), "Two", 2);
		UUID oneItem = gapItem(s.teacher(), s.part(), "Cats", 1, "cat");
		UUID twoItem = gapItem(s.teacher(), createPart(s.teacher(), two, "Part", 1), "Dogs", 1, "dog");
		createAccess(s.course(), s.student(), two);
		answerCorrect(s.student(), oneItem);
		answerCorrect(s.student(), twoItem);
		TestClient teacher = loggedInAs(A_EMAIL);
		TestClient anna = loggedInAs("anna@example.com");
		succeeds(close(teacher, s.course(), s.student(), two));

		// when the student reads the progress, and again after teacher A opens "Two" again
		JsonNode closed = ok(studentProgress(anna, s.course()));
		succeeds(open(teacher, s.course(), s.student(), two));
		JsonNode reopened = ok(studentProgress(anna, s.course()));

		// then "Two" has no counts and is out of the total, and with it open both are counted
		assertOpenLesson(closed.get("lessons").get(0), "One", 1, true, 1, 1, 0, 0, 0);
		assertClosedLesson(closed.get("lessons").get(1), "Two", 2);
		assertTotal(closed, 1, 1, 0, 0, 0);
		assertOpenLesson(reopened.get("lessons").get(0), "One", 1, true, 1, 1, 0, 0, 0);
		assertOpenLesson(reopened.get("lessons").get(1), "Two", 2, true, 1, 1, 0, 0, 0);
		assertTotal(reopened, 2, 2, 0, 0, 0);
	}

	@Test
	@DisplayName("[answers/R18-S4] Zeros for a lesson with nothing to answer, and an empty list for a course with no lessons")
	void studentReadsZerosAndEmptyCourse() {
		// given "Theory course" with an open lesson holding only a theory item, and the assigned "Empty course"
		UUID teacher = createTeacher(A_EMAIL, TEACHER_PASSWORD);
		UUID theoryCourse = createCourse(teacher, "Theory course", "en", "en");
		UUID student = assignedStudent(teacher, theoryCourse, "Anna", "anna@example.com");
		UUID lesson = createLesson(teacher, theoryCourse, "Rules", 1);
		createItem(teacher, createPart(teacher, lesson, "Part", 1), "theory", THEORY, 1, "Rule");
		createAccess(theoryCourse, student, lesson);
		UUID emptyCourse = createCourse(teacher, "Empty course", "en", "en");
		assignCourse(emptyCourse, student);
		TestClient anna = loggedInAs("anna@example.com");

		// when the student reads the progress of each course
		JsonNode theory = ok(studentProgress(anna, theoryCourse));
		JsonNode empty = ok(studentProgress(anna, emptyCourse));

		// then the lesson and the total are zeros, and the empty course has no lessons
		assertOpenLesson(theory.get("lessons").get(0), "Rules", 1, true, 0, 0, 0, 0, 0);
		assertTotal(theory, 0, 0, 0, 0, 0);
		assertEquals(0, empty.get("lessons").size());
		assertTotal(empty, 0, 0, 0, 0, 0);
	}

	@Test
	@DisplayName("[answers/R18-S5] Only the student's own answers are counted, and a stored result is not re-checked after an item edit")
	void studentCountsOnlyOwnAnswersAfterItemEdit() {
		// given Anna and "Борис" with "Cats" and "Dogs", "Борис" correct on both, Anna on "Cats", and "Cats" edited to the gap "lion"
		Open open = openGapFill("Anna", "anna@example.com", gap("cat"));
		UUID dogs = gapItem(open.teacher(), open.part(), "Dogs", 2, "dog");
		UUID boris = anotherOpenStudent(open, "Борис", "boris@example.com");
		answerCorrect(boris, open.item());
		answerCorrect(boris, dogs);
		answerCorrect(open.student(), open.item());
		succeeds(editGapFill(loggedInAs(A_EMAIL), open, 1, gap("lion")));

		// when Anna and "Борис" read their progress of the course
		JsonNode anna = ok(studentProgress(loggedInAs("anna@example.com"), open.course()));
		JsonNode borisBody = ok(studentProgress(loggedInAs("boris@example.com"), open.course()));

		// then Anna has one correct and one unanswered, "Борис" two correct
		assertOpenLesson(anna.get("lessons").get(0), "Greetings", 1, true, 2, 1, 0, 0, 1);
		assertTotal(anna, 2, 1, 0, 0, 1);
		assertOpenLesson(borisBody.get("lessons").get(0), "Greetings", 1, true, 2, 2, 0, 0, 0);
		assertTotal(borisBody, 2, 2, 0, 0, 0);
	}

	@Test
	@DisplayName("[answers/R18-S6] A foreign, unassigned, unassigned-later or unknown course is one 404")
	void studentSeesOneNotFoundForEveryOtherCourse() {
		// given Anna of teacher A assigned to "English B1" and "English B2", unassigned from "English B3", and teacher B's "Грамматика"
		UUID a = createTeacher(A_EMAIL, TEACHER_PASSWORD);
		UUID b = createTeacher(B_EMAIL, TEACHER_PASSWORD);
		UUID b1 = createCourse(a, "English B1", "en", "en");
		UUID b2 = createCourse(a, "English B2", "en", "en");
		UUID b3 = createCourse(a, "English B3", "en", "en");
		UUID grammar = createCourse(b, "Грамматика", "ru", null);
		UUID anna = assignedStudent(a, b1, "Anna", "anna@example.com");
		assignCourse(b2, anna);
		assignedStudent(b, grammar, "Борис", "boris@example.com");
		createLesson(a, b1, "Greetings", 1);
		createLesson(a, b2, "Greetings", 1);
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient teacherA = loggedInAs(A_EMAIL);
		TestClient admin = loggedInAdmin();

		// when Anna reads the other courses, after teacher A unassigns her from "English B2", and after the admin deactivates teacher A
		List<Response> responses = new ArrayList<>();
		responses.add(studentProgress(annaClient, b3));
		responses.add(studentProgress(annaClient, grammar));
		responses.add(studentProgress(annaClient, UUID.randomUUID()));
		responses.add(studentProgress(annaClient, "abc"));
		responses.add(studentProgress(annaClient, "123"));
		teacherA.delete("/api/teacher/courses/" + b2 + "/students/" + anna).then().statusCode(204);
		responses.add(studentProgress(annaClient, b2));
		admin.post("/api/admin/teachers/" + a + "/deactivate").then().statusCode(204);
		responses.add(studentProgress(annaClient, b1));

		// then every response is the same 404 with no title or count
		assertAllEqualHidden(responses);
	}

	@Test
	@DisplayName("[answers/R18-S7] A teacher, an admin and a visitor are refused before the lookup")
	void teacherAdminAndVisitorAreRefusedOnStudentEndpoint() {
		// given a student assigned to a course, a teacher, an admin, and a client with no session
		Setup s = englishWithLesson("Greetings", true);
		gapItem(s.teacher(), s.part(), "Cats", 1, "cat");
		TestClient teacher = loggedInAs(A_EMAIL);
		TestClient admin = loggedInAdmin();
		TestClient visitor = newClient();
		UUID unknown = UUID.randomUUID();

		// when they read the progress through the student endpoint, and the teacher and the admin for an unknown course id
		Response byTeacher = studentProgress(teacher, s.course());
		Response byAdmin = studentProgress(admin, s.course());
		Response byVisitor = studentProgress(visitor, s.course());
		Response teacherUnknown = studentProgress(teacher, unknown);
		Response adminUnknown = studentProgress(admin, unknown);

		// then 403 for the teacher and the admin, 401 for the client, and no title or count
		for (Response refused : List.of(byTeacher, byAdmin, teacherUnknown, adminUnknown)) {
			assertForbidden(refused);
		}
		assertUnauthenticated(byVisitor);
		for (Response response : List.of(byTeacher, byAdmin, byVisitor, teacherUnknown, adminUnknown)) {
			assertAbsent(response, "Greetings", "English", "answerable", "unanswered");
		}
	}

	@Test
	@DisplayName("[answers/R18-S8] A removed student is not found")
	void removedStudentIsNotFound() {
		// given Anna assigned to a course of teacher A with an open lesson holding an answered item, with a valid session
		Open open = openGapFill("Anna", "anna@example.com", gap("cat"));
		answerCorrect(open.student(), open.item());
		TestClient anna = loggedInAs("anna@example.com");
		TestClient teacher = loggedInAs(A_EMAIL);

		// when teacher A removes Anna from their students and she reads her progress of the course
		teacher.delete("/api/teacher/students/" + open.student()).then().statusCode(204);
		Response response = studentProgress(anna, open.course());

		// then the response is the 404 with no title or count
		assertHiddenWithoutData(response);
	}
}
