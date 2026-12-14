package com.teachdash.homework.api;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.homework.support.StudentHomeworkApiTest;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** homework R6: a homework locks its items against the student's own changes. */
class StudentHomeworkLockApiTest extends StudentHomeworkApiTest {

	private static final UUID FIRST_ID = UUID.fromString("00000000-0000-0000-0000-000000000001");

	private static final UUID SECOND_ID = UUID.fromString("00000000-0000-0000-0000-000000000002");

	private UUID answeredItem(UUID teacher, UUID part, UUID student, String title, int position) {
		UUID item = createGapFillItem(teacher, part, title, position, 1, gap("кот"));
		createAnswer(student, item, "wrong", "[\"пёс\"]");
		return item;
	}

	private static boolean lockedInHomework(JsonNode homework, UUID item) {
		for (JsonNode candidate : homework.get("items")) {
			if (item.toString().equals(candidate.get("id").asString())) {
				return candidate.get("locked").asBoolean();
			}
		}
		throw new IllegalStateException("No item " + item + " in the homework read");
	}

	private static boolean lockedInAnswers(JsonNode entries, UUID item) {
		return entryOf(entries, item).get("locked").asBoolean();
	}

	@Test
	@DisplayName("[homework/R6-S1] The lock follows the status of the homework and the state of the item")
	void theLockFollowsTheStatusOfTheHomeworkAndTheStateOfTheItem() {
		// given a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" of teacher A, a lesson open for her holding gap-fill items answered by her
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID anna = assignedStudent(teacher, course, "Анна Иванова", "anna@example.com");
		UUID lesson = createLesson(teacher, course, "Урок", 1);
		createAccess(course, anna, lesson);
		UUID part = createPart(teacher, lesson, "Часть", 1);
		UUID a = answeredItem(teacher, part, anna, "А", 1);
		UUID b = answeredItem(teacher, part, anna, "Б", 2);
		UUID v = answeredItem(teacher, part, anna, "В", 3);
		UUID g = answeredItem(teacher, part, anna, "Г", 4);
		UUID d = answeredItem(teacher, part, anna, "Д", 5);
		UUID e = answeredItem(teacher, part, anna, "Е", 6);
		UUID zh = answeredItem(teacher, part, anna, "Ж", 7);
		// and homework of hers created directly with the statuses and states of the scenario, "Ж" in no homework
		Instant now = Instant.now(clock);
		UUID onReview = createHomework(teacher, course, anna, null, null, null, "on review", now, a);
		UUID completed = createHomework(teacher, course, anna, null, null, null, "completed", now, b);
		UUID returned = createHomework(teacher, course, anna, null, null, null, "returned", now, v, g, d);
		setItemState(returned, v, "done");
		setItemState(returned, g, "redo");
		setItemState(returned, d, "todo");
		UUID fresh = createHomework(teacher, course, anna, null, null, null, "new", now, e);
		TestClient client = loggedInAs("anna@example.com");

		// when Анна reads each of the four homework and the answers of the lesson
		JsonNode onReviewRead = okHomework(readHomework(client, onReview));
		JsonNode completedRead = okHomework(readHomework(client, completed));
		JsonNode returnedRead = okHomework(readHomework(client, returned));
		JsonNode freshRead = okHomework(readHomework(client, fresh));
		JsonNode answers = okEntries(studentReads(client, course, lesson), 7);

		// then in the homework reads locked is true for "А", "Б" and "В" and false for "Г", "Д" and "Е"
		assertAll(
				() -> assertTrue(lockedInHomework(onReviewRead, a)),
				() -> assertTrue(lockedInHomework(completedRead, b)),
				() -> assertTrue(lockedInHomework(returnedRead, v)),
				() -> assertEquals(false, lockedInHomework(returnedRead, g)),
				() -> assertEquals(false, lockedInHomework(returnedRead, d)),
				() -> assertEquals(false, lockedInHomework(freshRead, e)));
		// and the answers read gives locked true for "А", "Б" and "В" and false for the others including "Ж"
		assertAll(
				() -> assertTrue(lockedInAnswers(answers, a)),
				() -> assertTrue(lockedInAnswers(answers, b)),
				() -> assertTrue(lockedInAnswers(answers, v)),
				() -> assertEquals(false, lockedInAnswers(answers, g)),
				() -> assertEquals(false, lockedInAnswers(answers, d)),
				() -> assertEquals(false, lockedInAnswers(answers, e)),
				() -> assertEquals(false, lockedInAnswers(answers, zh)));
	}

	@Test
	@DisplayName("[homework/R6-S2] The newest homework that holds the item decides, and on a tie the smaller id")
	void theNewestHomeworkThatHoldsTheItemDecidesAndOnATieTheSmallerId() {
		// given a logged-in student "Anna Smith" assigned to a course of teacher A, a lesson open for her holding the answered gap-fill items "X", "Y" and "W"
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID anna = assignedStudent(teacher, course, "Anna Smith", "anna@example.com");
		UUID lesson = createLesson(teacher, course, "Greetings", 1);
		createAccess(course, anna, lesson);
		UUID part = createPart(teacher, lesson, "Hello", 1);
		UUID x = answeredItem(teacher, part, anna, "X", 1);
		UUID y = answeredItem(teacher, part, anna, "Y", 2);
		UUID w = answeredItem(teacher, part, anna, "W", 3);
		// and homework created directly: "X" in a completed homework at 10:00 and a new one at 11:00, "Y" in a completed one at 10:00 and one on review at 11:00
		Instant ten = Instant.parse("2026-03-10T10:00:00Z");
		Instant eleven = Instant.parse("2026-03-10T11:00:00Z");
		Instant twelve = Instant.parse("2026-03-10T12:00:00Z");
		createHomework(teacher, course, anna, null, null, null, "completed", ten, x);
		createHomework(teacher, course, anna, null, null, null, "new", eleven, x);
		createHomework(teacher, course, anna, null, null, null, "completed", ten, y);
		createHomework(teacher, course, anna, null, null, null, "on review", eleven, y);
		// and "W" in two homework created at 12:00, the one with the smaller id on review and the other new
		createHomework(FIRST_ID, teacher, course, anna, null, null, null, "on review", twelve, w);
		createHomework(SECOND_ID, teacher, course, anna, null, null, null, "new", twelve, w);
		TestClient client = loggedInAs("anna@example.com");

		// when Anna submits a new answer to "X", "Y" and "W" and reads the answers of the lesson
		Response submitX = submit(client, course, lesson, x, "кот");
		Response submitY = submit(client, course, lesson, y, "кот");
		Response submitW = submit(client, course, lesson, w, "кот");
		JsonNode answers = okEntries(studentReads(client, course, lesson), 3);

		// then the submit to "X" is 200 and those to "Y" and "W" are 409 HOMEWORK_LOCKED
		assertEquals(200, submitX.statusCode(), submitX.asString());
		assertLocked(submitY);
		assertLocked(submitW);
		// and the answers read gives locked false for "X" (now holding the new answer) and true for "Y" and "W"
		assertEquals(false, lockedInAnswers(answers, x));
		assertEquals(strings("кот"), entryOf(answers, x).get("answer"));
		assertTrue(lockedInAnswers(answers, y));
		assertTrue(lockedInAnswers(answers, w));
	}

	@Test
	@DisplayName("[homework/R6-S3] The teacher's verdict, comment and reset are not locked")
	void theTeachersVerdictCommentAndResetAreNotLocked() {
		// given teacher A with a student "Анна Иванова" assigned to a course, a lesson open for her holding three voice-recording items answered with files
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID anna = assignedStudent(teacher, course, "Анна Иванова", "anna@example.com");
		UUID lesson = createLesson(teacher, course, "Урок", 1);
		createAccess(course, anna, lesson);
		UUID part = createPart(teacher, lesson, "Часть", 1);
		UUID hello = createItem(teacher, part, "voice-recording", VOICE_NO_TEXT, 1, "Скажи привет");
		UUID bye = createItem(teacher, part, "voice-recording", VOICE_NO_TEXT, 2, "Say bye");
		UUID third = createItem(teacher, part, "voice-recording", VOICE_NO_TEXT, 3, "Third");
		TestClient student = loggedInAs("anna@example.com");
		TestClient teacherClient = loggedInAs("a@example.com");
		Row helloFile = submitVoice(student, teacher, anna, course, lesson, hello);
		Row byeFile = submitVoice(student, teacher, anna, course, lesson, bye);
		Row thirdFile = submitVoice(student, teacher, anna, course, lesson, third);
		// and the first two in a homework on review and the third in a completed homework, created directly
		Instant now = Instant.now(clock);
		createHomework(teacher, course, anna, null, null, null, "on review", now, hello, bye);
		createHomework(teacher, course, anna, null, null, null, "completed", now, third);
		String submittedAt = readAnswer(anna, hello).submittedAt().toString();
		String base = "/api/teacher/courses/" + course + "/students/" + anna + "/lessons/" + lesson;

		// when teacher A sends the verdict PUT (correct) and the comment PUT for "Скажи привет", the student reads the answers of the lesson, and teacher A resets "Say bye" and the lesson
		Response verdict = teacherClient.put(base + "/items/" + hello + "/answer/verdict",
				"{\"result\": \"correct\", \"submittedAt\": \"" + submittedAt + "\"}");
		Response comment = teacherClient.put(base + "/items/" + hello + "/answer/comment",
				"{\"text\": \"Хорошо, ёлка\", \"submittedAt\": \"" + submittedAt + "\"}");
		JsonNode answers = okEntries(studentReads(student, course, lesson), 3);
		Response resetItem = teacherClient.delete(base + "/items/" + bye + "/answer");
		Response resetLesson = teacherClient.delete(base + "/answers");

		// then every teacher response is 204
		for (Response response : List.of(verdict, comment, resetItem, resetLesson)) {
			assertEquals(204, response.statusCode(), response.asString());
		}
		// and the verdict and comment are stored and the student's read gives locked true for "Скажи привет"
		assertTrue(lockedInAnswers(answers, hello));
		assertEquals("correct", entryOf(answers, hello).get("result").asString());
		assertEquals("Хорошо, ёлка", entryOf(answers, hello).get("comment").asString());
		// and after the lesson reset the student has no answer row for the lesson's items and the files go as in item-voice-recording R2
		assertEquals(0, countAnswers());
		assertTrue(files().links().isEmpty());
		for (Row file : List.of(helloFile, byeFile, thirdFile)) {
			assertFalse(files().rowExists(file.id()));
		}
	}
}
