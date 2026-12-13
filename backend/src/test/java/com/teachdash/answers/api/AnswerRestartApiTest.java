package com.teachdash.answers.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.answers.support.AnswerReviewApiTest;
import com.teachdash.answers.support.HeldLock;
import com.teachdash.media.support.AnswerFiles;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.media.support.LogCapture;
import com.teachdash.media.support.PhotoFixtures;
import com.teachdash.media.support.RecordingFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** answers R15: the student restarts one item or a lesson by deleting their own answers. */
class AnswerRestartApiTest extends AnswerReviewApiTest {

	private static final String LOCK_ITEM = "select 1 from items where id = ? for update";

	private static final String LOCK_ACCESS_UPDATE = """
			select 1 from lesson_access where course_id = ? and student_id = ? and lesson_id = ? for update
			""";

	private static final String LOCK_ACCESS_SHARE = """
			select 1 from lesson_access where course_id = ? and student_id = ? and lesson_id = ? for share
			""";

	private static Response restartItem(TestClient client, Object course, Object lesson, Object item) {
		return client.delete(answerPath(course, lesson, item));
	}

	private static Response restartLesson(TestClient client, Object course, Object lesson) {
		return client.delete(studentAnswersPath(course, lesson));
	}

	@Test
	@DisplayName("[answers/R15-S1] Deleting one item removes its row with the result, verdict, comment and file links, and nothing else")
	void deletingOneItemRemovesItsRowAndNothingElse() {
		// given "Anna Smith" and "Boris Black" of teacher A in "English B1", a lesson open for both with the voice item "Say hello" and the gap-fill item "Cats"
		Answered a = answeredVoice();
		VoiceOpen open = a.open();
		UUID cats = createGapFillItem(open.teacher(), open.part(), "Cats", 2, 1, gap("cat"));
		UUID boris = anotherVoiceStudent(open, "Boris Black", "boris@example.com");
		// and Anna's answer to "Say hello" with a file, the verdict correct and the comment "Good", Anna's answer to "Cats", Boris's answer to "Say hello" with a file
		setVerdict(a.studentId(), a.item(), "correct", now());
		setComment(a.studentId(), a.item(), "Good", now());
		createAnswer(a.studentId(), cats, "correct", "[\"cat\"]");
		Row borisFile = submitVoice(loggedInAs("boris@example.com"), open.teacher(), boris, open.course(),
				open.lesson(), a.item());
		List<String> before = tableState();
		List<AnswerFiles.Link> linksBefore = files().links();

		// when Anna deletes her answer to "Say hello"
		Response response = restartItem(a.student(), open.course(), open.lesson(), a.item());

		// then the response is 204 with no body
		assertNoContent(response);
		// and Anna's row for "Say hello" and its answer_media link are gone
		assertNull(readAnswer(a.studentId(), a.item()));
		assertEquals(withoutLinks(linksBefore, a.studentId(), a.item()), files().links());
		// and Anna's answer to "Cats" and Boris's row and link are unchanged
		assertEquals(without(before, a.studentId(), a.item()), tableState());
		assertTrue(files().links().contains(new AnswerFiles.Link(boris, a.item(), borisFile.id())));
		// and the lesson read of the teacher shows no entry for "Say hello" for Anna
		JsonNode entries = okEntries(teacherReads(a.teacher(), open.course(), a.studentId(), open.lesson()), 1);
		assertEquals(cats.toString(), entries.get(0).get("itemId").asString());
	}

	@Test
	@DisplayName("[answers/R15-S2] Deleting a lesson removes all the student's answers of that lesson only")
	void deletingALessonRemovesAllTheStudentsAnswersOfThatLessonOnly() {
		// given "Анна Иванова" and "Борис" in "Литература 9 класс" (ru), the lessons "Сказки" and "Басни" open for both, each with a gap-fill and a voice item
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID anna = assignedStudent(teacher, course, "Анна Иванова", "anna@example.com");
		UUID boris = assignedStudent(teacher, course, "Борис", "boris@example.com");
		UUID tales = createLesson(teacher, course, "Сказки", 1);
		UUID fables = createLesson(teacher, course, "Басни", 2);
		UUID talesPart = createPart(teacher, tales, "Часть", 1);
		UUID fablesPart = createPart(teacher, fables, "Часть", 1);
		for (UUID lesson : List.of(tales, fables)) {
			createAccess(course, anna, lesson);
			createAccess(course, boris, lesson);
		}
		UUID talesVoice = voiceItem(teacher, talesPart, 1);
		UUID talesGap = createGapFillItem(teacher, talesPart, "Кот", 2, 1, gap("кот"));
		UUID fablesVoice = voiceItem(teacher, fablesPart, 1);
		UUID fablesGap = createGapFillItem(teacher, fablesPart, "Лиса", 2, 1, gap("лиса"));
		// and Анна's answers to all four items (the voice answers with files, one with a verdict and a comment), Борис's answers to the same items
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");
		Row talesFile = submitVoice(annaClient, teacher, anna, course, tales, talesVoice);
		Row fablesFile = submitVoice(annaClient, teacher, anna, course, fables, fablesVoice);
		createAnswer(anna, talesGap, "correct", "[\"кот\"]");
		createAnswer(anna, fablesGap, "correct", "[\"лиса\"]");
		setVerdict(anna, talesVoice, "correct", now());
		setComment(anna, talesVoice, "Хорошо", now());
		submitVoice(borisClient, teacher, boris, course, tales, talesVoice);
		submitVoice(borisClient, teacher, boris, course, fables, fablesVoice);
		createAnswer(boris, talesGap, "wrong", "[\"пёс\"]");
		createAnswer(boris, fablesGap, "wrong", "[\"пёс\"]");
		// and Анна's answer in a second course of teacher A
		UUID course2 = createCourse(teacher, "Литература 10 класс", "ru", null);
		assignCourse(course2, anna);
		UUID part2 = createPart(teacher, createLesson(teacher, course2, "Поэмы", 1), "Часть", 1);
		UUID gap2 = createGapFillItem(teacher, part2, "Дом", 1, 1, gap("дом"));
		createAnswer(anna, gap2, "correct", "[\"дом\"]");
		List<String> before = tableState();
		List<AnswerFiles.Link> linksBefore = files().links();

		// when Анна deletes the answers of "Сказки"
		Response response = restartLesson(annaClient, course, tales);

		// then the response is 204
		assertNoContent(response);
		// and Анна has no row, no link and no file row for the two items of "Сказки"
		assertNull(readAnswer(anna, talesVoice));
		assertNull(readAnswer(anna, talesGap));
		assertEquals(withoutLinks(linksBefore, anna, talesVoice), files().links());
		assertFalse(files().rowExists(talesFile.id()));
		// and her two answers of "Басни" and her answer in the second course are unchanged, and Борис's four rows are unchanged
		assertEquals(without(before, anna, talesVoice, talesGap), tableState());
		assertTrue(files().rowExists(fablesFile.id()));
	}

	@Test
	@DisplayName("[answers/R15-S3] 204 when nothing is stored, and on a repeat, on both endpoints")
	void noContentWhenNothingIsStoredAndOnARepeat() {
		// given "Anna Smith" with a lesson open holding a gap-fill item and a theory item, no answer of Anna, and another student's answer to the gap-fill item
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		createItem(open.teacher(), open.part(), "theory", allTypePayloads().get("theory"), 2, "Rule");
		UUID boris = anotherOpenStudent(open, "Boris Black", "boris@example.com");
		createAnswer(boris, open.item(), "wrong", "[\"dog\"]");
		TestClient anna = loggedInAs("anna@example.com");
		List<String> before = tableState();

		// when Anna sends the item DELETE for the gap-fill item twice and the lesson DELETE twice
		List<Response> responses = new ArrayList<>();
		responses.add(restartItem(anna, open.course(), open.lesson(), open.item()));
		responses.add(restartItem(anna, open.course(), open.lesson(), open.item()));
		responses.add(restartLesson(anna, open.course(), open.lesson()));
		responses.add(restartLesson(anna, open.course(), open.lesson()));

		// then all four responses are 204 with no body
		for (Response response : responses) {
			assertNoContent(response);
		}
		// and no row has changed, and the other student's answer is unchanged
		assertEquals(before, tableState());
		assertNotNull(readAnswer(boris, open.item()));
	}

	@Test
	@DisplayName("[answers/R15-S4] The student answers again at once with a fresh row, and the old verdict and comment are refused")
	void theStudentAnswersAgainAtOnceWithAFreshRow() {
		// given "Anna Smith" with a voice item answered with F1, the verdict correct and the comment "Good" set by teacher A, her submittedAt read by the teacher, and a second file F2
		Answered a = answeredVoice();
		VoiceOpen open = a.open();
		setVerdict(a.studentId(), a.item(), "correct", now());
		setComment(a.studentId(), a.item(), "Good", now());
		String sa = submittedAtOf(a.studentId(), a.item());
		Row second = files().create(a.studentId(), open.teacher(), RecordingFixtures.webm(800));
		String verdictPath = verdictPath(open.course(), a.studentId(), open.lesson(), a.item());

		// when Anna deletes the answer, teacher A sends PUT and DELETE on the verdict and the comment, the clock advances a minute, Anna submits F2, and teacher A sends the two PUT again with the old submittedAt
		Response deleted = restartItem(a.student(), open.course(), open.lesson(), a.item());
		List<Response> refused = new ArrayList<>();
		refused.add(a.teacher().put(verdictPath, verdictBody("correct", sa)));
		refused.add(put(a, body("Good", sa)));
		refused.add(a.teacher().delete(verdictPath));
		refused.add(delete(a, a.item()));
		testClock().advance(java.time.Duration.ofMinutes(1));
		Response submit = submitRaw(a.student(), open.course(), open.lesson(), a.item(), mediaBody(second.id()));
		Response staleVerdict = a.teacher().put(verdictPath, verdictBody("correct", sa));
		Response staleComment = put(a, body("Good", sa));

		// then the delete is 204
		assertNoContent(deleted);
		// and the four writes before the submit are 404 NOT_FOUND with no errors property
		for (Response response : refused) {
			assertNotFoundResponse(response);
		}
		// and the submit is 200 unchecked and the new row has checked_at null, no comment and F2 only
		submit.then().statusCode(200);
		assertEquals("unchecked", submit.jsonPath().getString("result"));
		assertEquals(new Verdict("unchecked", null), verdictOf(a.studentId(), a.item()));
		assertEquals(new Comment(null, null), commentOf(a.studentId(), a.item()));
		assertEquals(voiceAnswer(second), answerOf(readAnswer(a.studentId(), a.item())));
		assertEquals(List.of(new AnswerFiles.Link(a.studentId(), a.item(), second.id())), files().links());
		// and the last two writes are 409 ANSWER_CHANGED and the row is unchanged
		assertConflict(staleVerdict, "ANSWER_CHANGED");
		assertConflict(staleComment, "ANSWER_CHANGED");
		assertEquals(new Verdict("unchecked", null), verdictOf(a.studentId(), a.item()));
		assertEquals(new Comment(null, null), commentOf(a.studentId(), a.item()));
	}

	@Test
	@DisplayName("[answers/R15-S5] Voice and photo files go by the replace rule")
	void voiceAndPhotoFilesGoByTheReplaceRule() {
		// given the test limits (student quota 3000), "Anna Smith" with a voice item answered with F1 (1000 bytes) and a photo item answered with P1 and P2 (600 bytes each) in an open lesson
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna Smith", "anna@example.com");
		UUID voice = voiceItem(teacher, open.part(), 1);
		UUID photo = photoItem(teacher, open.part(), 2, 3);
		Row f1 = files().linkedFile(open.student(), teacher, voice, RecordingFixtures.webm(1000));
		List<Row> photos = files().linkedImages(open.student(), teacher, photo, PhotoFixtures.png(600),
				PhotoFixtures.png(600));
		// and a never-submitted file F3 of 500 bytes, and Boris's answered voice file F4 of the same item
		Row f3 = files().create(open.student(), teacher, RecordingFixtures.webm(500));
		UUID boris = anotherVoiceStudent(open, "Boris Black", "boris@example.com");
		Row f4 = files().linkedFile(boris, teacher, voice, RecordingFixtures.webm(1000));
		TestClient anna = loggedInAs("anna@example.com");

		// when Anna deletes the voice answer, and then deletes the lesson's answers
		Response first = restartItem(anna, open.course(), open.lesson(), voice);
		boolean f1RowGone = !files().rowExists(f1.id());
		boolean f1BytesGone = !files().bytesExist(f1);
		long usedAfterFirst = files().usedBytes(open.student());
		Response readF1 = anna.get("/api/media/" + f1.id());
		Response second = restartLesson(anna, open.course(), open.lesson());

		// then after the first delete the row of F1 and its bytes are gone, reading F1 gives 404 and Anna's files hold 1700 bytes
		assertNoContent(first);
		assertTrue(f1RowGone, "the row of F1 is gone");
		assertTrue(f1BytesGone, "the bytes of F1 are gone");
		assertNotFoundResponse(readF1);
		assertEquals(1700, usedAfterFirst);
		// and after the second delete P1 and P2 are gone the same way and her files hold 500 bytes (F3)
		assertNoContent(second);
		for (Row photoFile : photos) {
			assertFalse(files().rowExists(photoFile.id()));
			assertFalse(files().bytesExist(photoFile));
		}
		assertEquals(500, files().usedBytes(open.student()));
		assertTrue(files().rowExists(f3.id()));
		// and F4 of Boris keeps its row, link and bytes
		assertTrue(files().rowExists(f4.id()));
		assertTrue(files().bytesExist(f4));
		assertEquals(List.of(new AnswerFiles.Link(boris, voice, f4.id())), files().links());
	}

	@Test
	@DisplayName("[answers/R15-S6] A closed, unassigned, unknown or foreign lesson or item, an item of another lesson and an item that cannot be answered are one 404")
	void aClosedUnassignedUnknownOrForeignLessonOrItemIsOneIdentical404() {
		// given teacher A with "Anna" in "English B1": "Greetings" open with an answered gap-fill item, a theory, an embed and a link item, "Food" closed with an answered gap-fill item
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID b1 = createCourse(teacherA, "English B1", "en", "en");
		UUID anna = assignedStudent(teacherA, b1, "Anna", "anna@example.com");
		UUID greetings = createLesson(teacherA, b1, "Greetings", 1);
		UUID greetingsPart = createPart(teacherA, greetings, "Hello", 1);
		createAccess(b1, anna, greetings);
		UUID greetingsItem = createGapFillItem(teacherA, greetingsPart, "Cats", 1, 1, gap("cat"));
		createAnswer(anna, greetingsItem, "correct", "[\"cat\"]");
		UUID theory = createItem(teacherA, greetingsPart, "theory", allTypePayloads().get("theory"), 2, "Rule");
		UUID embed = createItem(teacherA, greetingsPart, "embed", allTypePayloads().get("embed"), 3, "Embed");
		UUID link = createItem(teacherA, greetingsPart, "link", allTypePayloads().get("link"), 4, "Link");
		UUID food = createLesson(teacherA, b1, "Food", 2);
		UUID foodItem = createGapFillItem(teacherA, createPart(teacherA, food, "Fruit", 1), "Pears", 1, 1,
				gap("pear"));
		createAnswer(anna, foodItem, "correct", "[\"pear\"]");
		// and "Вера" assigned to no course, and an item in a course Anna is not assigned to
		teacherStudent(teacherA, "Вера", "vera@example.com");
		UUID b2 = createCourse(teacherA, "English B2", "en", "en");
		UUID travel = createLesson(teacherA, b2, "Travel", 1);
		UUID travelItem = createGapFillItem(teacherA, createPart(teacherA, travel, "Trips", 1), "Planes", 1, 1,
				gap("plane"));
		// and teacher B with "Грамматика", "Глагол" and "Борис" with an answered item
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID boris = assignedStudent(teacherB, grammar, "Борис", "boris@example.com");
		UUID verb = createLesson(teacherB, grammar, "Глагол", 1);
		UUID verbItem = createGapFillItem(teacherB, createPart(teacherB, verb, "Часть", 1), "Бежать", 1, 1,
				gap("бежать"));
		createAccess(grammar, boris, verb);
		createAnswer(boris, verbItem, "correct", "[\"бежать\"]");
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient veraClient = loggedInAs("vera@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");
		List<String> before = tableState();

		// when Anna sends the item DELETE for the item of "Food", the item of "Food" through "Greetings", the theory, embed and link items, an unknown item, the unassigned course's item, B's item through B's and A's ids
		List<Response> responses = new ArrayList<>();
		List<Object[]> items = new ArrayList<>();
		items.add(new Object[] { b1, food, foodItem });
		items.add(new Object[] { b1, greetings, foodItem });
		items.add(new Object[] { b1, greetings, theory });
		items.add(new Object[] { b1, greetings, embed });
		items.add(new Object[] { b1, greetings, link });
		items.add(new Object[] { b1, greetings, UUID.randomUUID() });
		items.add(new Object[] { b2, travel, travelItem });
		items.add(new Object[] { grammar, verb, verbItem });
		items.add(new Object[] { b1, greetings, verbItem });
		for (Object[] ids : items) {
			responses.add(restartItem(annaClient, ids[0], ids[1], ids[2]));
		}
		// and the lesson DELETE for "Food", an unknown lesson, an unknown course and B's lesson
		responses.add(restartLesson(annaClient, b1, food));
		responses.add(restartLesson(annaClient, b1, UUID.randomUUID()));
		responses.add(restartLesson(annaClient, UUID.randomUUID(), greetings));
		responses.add(restartLesson(annaClient, grammar, verb));
		// and both with the malformed ids "abc" and "123" in each place
		for (String malformed : List.of("abc", "123")) {
			responses.add(restartItem(annaClient, malformed, greetings, greetingsItem));
			responses.add(restartItem(annaClient, b1, malformed, greetingsItem));
			responses.add(restartItem(annaClient, b1, greetings, malformed));
			responses.add(restartLesson(annaClient, malformed, greetings));
			responses.add(restartLesson(annaClient, b1, malformed));
		}
		// and "Вера" sends both for "Greetings", and "Борис" sends both with A's ids
		responses.add(restartItem(veraClient, b1, greetings, greetingsItem));
		responses.add(restartLesson(veraClient, b1, greetings));
		responses.add(restartItem(borisClient, b1, greetings, greetingsItem));
		responses.add(restartLesson(borisClient, b1, greetings));

		// then every response is 404 NOT_FOUND with no errors property and equal bodies, none contains a title
		for (Response response : responses) {
			assertNotFoundResponse(response);
			assertEquals(bodyOf(responses.get(0)), bodyOf(response));
			response.then()
					.body(not(containsString("Greetings")))
					.body(not(containsString("Food")))
					.body(not(containsString("Глагол")))
					.body(not(containsString("Грамматика")));
		}
		// and no row of any student has changed
		assertEquals(before, tableState());
	}

	@Test
	@DisplayName("[answers/R15-S7] A removed student and the student of a deactivated teacher are not found")
	void aRemovedStudentAndTheStudentOfADeactivatedTeacherAreNotFound() {
		// given "Anna" of teacher A and "Вера" of teacher B, each in a course with a lesson open and an answered item, and each with a valid session
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		Answered anna = answeredVoiceFor(teacherA, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		Answered vera = answeredVoiceFor(teacherB, "Грамматика", "ru", null, "Вера", "vera@example.com");
		TestClient admin = loggedInAdmin();

		// when teacher A removes Anna from their students and the admin deactivates teacher B, and then each student sends the item DELETE and the lesson DELETE
		anna.teacher().delete("/api/teacher/students/" + anna.studentId()).then().statusCode(204);
		admin.post("/api/admin/teachers/" + teacherB + "/deactivate").then().statusCode(204);
		List<Response> responses = new ArrayList<>();
		responses.add(restartItem(anna.student(), anna.open().course(), anna.open().lesson(), anna.item()));
		responses.add(restartLesson(anna.student(), anna.open().course(), anna.open().lesson()));
		responses.add(restartItem(vera.student(), vera.open().course(), vera.open().lesson(), vera.item()));
		responses.add(restartLesson(vera.student(), vera.open().course(), vera.open().lesson()));

		// then all four responses are 404 NOT_FOUND with no errors property and equal bodies
		for (Response response : responses) {
			assertNotFoundResponse(response);
			assertEquals(bodyOf(responses.get(0)), bodyOf(response));
		}
		// and answers has no row of either student
		assertEquals(0, countAnswers());
	}

	@Test
	@DisplayName("[answers/R15-S8] A teacher, an admin and a visitor are refused before the lookup")
	void aTeacherAnAdminAndAVisitorAreRefusedBeforeTheLookup() {
		// given teacher A with a student in a course with a lesson open holding an answered item, an admin, and a client with no session
		Answered a = answeredVoice();
		VoiceOpen open = a.open();
		TestClient admin = loggedInAdmin();
		TestClient visitor = newClient();
		List<String> before = tableState();

		// when teacher A, the admin and the client send both DELETE as for a student, and teacher A and the admin send them for an unknown item and an unknown lesson
		List<Response> forbidden = new ArrayList<>();
		for (TestClient client : List.of(a.teacher(), admin)) {
			forbidden.add(restartItem(client, open.course(), open.lesson(), a.item()));
			forbidden.add(restartLesson(client, open.course(), open.lesson()));
			forbidden.add(restartItem(client, open.course(), open.lesson(), UUID.randomUUID()));
			forbidden.add(restartLesson(client, open.course(), UUID.randomUUID()));
		}
		List<Response> unauthenticated = new ArrayList<>();
		unauthenticated.add(restartItem(visitor, open.course(), open.lesson(), a.item()));
		unauthenticated.add(restartLesson(visitor, open.course(), open.lesson()));

		// then the responses of teacher A and the admin are 403 FORBIDDEN, those of the client are 401 UNAUTHENTICATED
		for (Response response : forbidden) {
			assertForbidden(response);
		}
		for (Response response : unauthenticated) {
			assertUnauthenticated(response);
		}
		// and the student's answer is unchanged
		assertEquals(before, tableState());
	}

	@Test
	@DisplayName("[answers/R15-S9] A close, an unassign, a student removal or a teacher deactivation racing a delete never gives a 500")
	void anEndingRacingADeleteNeverGivesA500() throws Exception {
		// given "Anna", "Борис" and "Вера", Anna and Борис assigned to a course of teacher A and Вера to a course of teacher B, each with a lesson open and a voice item answered with a file
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		Answered anna = answeredVoiceFor(teacherA, "English B1", "en", "en", "Anna", "anna@example.com");
		AnsweredLesson annaLesson2 = answeredLesson(anna, "Second", 2);
		AnsweredLesson annaLesson3 = answeredLesson(anna, "Third", 3);
		UUID cyril = anotherVoiceStudent(anna.open(), "Cyril", "cyril@example.com");
		submitVoice(loggedInAs("cyril@example.com"), teacherA, cyril, anna.open().course(), anna.open().lesson(),
				anna.item());
		Answered boris = answeredVoiceFor(teacherA, "Английский B2", "ru", "en", "Борис", "boris@example.com");
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		Answered vera = answeredVoiceFor(teacherB, "Грамматика", "ru", null, "Вера", "vera@example.com");
		TestClient admin = loggedInAdmin();
		AnswerRow cyrilBefore = readAnswer(cyril, anna.item());
		AnswerRow lesson2Before = readAnswer(anna.studentId(), annaLesson2.item());

		// when in five runs the delete is sent and seen waiting behind the held lock, the ending is sent and seen waiting too, and the lock is released
		Raced close = itemThenEnding(anna, anna.item(), "the close",
				() -> close(anna.teacher(), anna.open().course(), anna.studentId(), anna.open().lesson()));
		AnswerRow lesson1AfterClose = readAnswer(anna.studentId(), anna.item());
		AnswerRow lesson2AfterClose = readAnswer(anna.studentId(), annaLesson2.item());
		Raced lessonClose;
		try (HeldLock lock = new HeldLock(dataSource, LOCK_ACCESS_UPDATE, anna.open().course(), anna.studentId(),
				annaLesson2.lesson())) {
			lessonClose = race(lock,
					new Step("the delete", () -> {
					}, () -> restartLesson(anna.student(), anna.open().course(), annaLesson2.lesson())),
					new Step("the close", () -> {
					}, () -> close(anna.teacher(), anna.open().course(), anna.studentId(), annaLesson2.lesson())));
		}
		Raced unassign = itemThenEnding(anna, annaLesson3.item(), "the unassign", () -> anna.teacher()
				.delete("/api/teacher/courses/" + anna.open().course() + "/students/" + anna.studentId()));
		Raced removal = itemThenEnding(boris, boris.item(), "the removal",
				() -> boris.teacher().delete("/api/teacher/students/" + boris.studentId()));
		Raced deactivation = itemThenEnding(vera, vera.item(), "the deactivation",
				() -> admin.post("/api/admin/teachers/" + teacherB + "/deactivate"));

		// then in each run the delete is 204 and the ending is 204
		for (Raced raced : List.of(close, lessonClose, unassign, removal, deactivation)) {
			Response deleted = raced.responses().get(0);
			Response ending = raced.responses().get(1);
			assertAll(
					() -> assertEquals(204, deleted.statusCode(), described("the delete", deleted)),
					() -> assertEquals(204, ending.statusCode(), described("the ending", ending)));
		}
		// and the ended student has no answer, and no file row or link of the answer that was deleted
		assertNothingLeft(anna.studentId(), anna.open().course());
		assertNothingLeft(boris.studentId(), boris.open().course());
		assertNothingLeft(vera.studentId(), vera.open().course());
		for (Row file : List.of(anna.file(), annaLesson2.file(), annaLesson3.file(), boris.file(), vera.file())) {
			assertFalse(files().rowExists(file.id()), "the file row of a deleted answer is gone");
			assertEquals(0, files().linkCount(file.id()));
		}
		// and for the close, the lesson held no answer of Anna and her other lessons were unchanged
		assertNull(lesson1AfterClose);
		assertNotNull(lesson2Before);
		assertEquals(lesson2Before, lesson2AfterClose);
		// and the answers of other students are unchanged
		assertEquals(cyrilBefore, readAnswer(cyril, anna.item()));
	}

	private Raced itemThenEnding(Answered a, UUID item, String endingName, Callable<Response> ending)
			throws Exception {
		try (HeldLock lock = new HeldLock(dataSource, LOCK_ITEM, item)) {
			return race(lock,
					new Step("the delete", () -> {
					}, () -> restartItem(a.student(), a.open().course(), lessonOf(item), item)),
					new Step(endingName, () -> {
					}, ending));
		}
	}

	@Test
	@DisplayName("[answers/R15-S12] A locked item is refused by the item delete and kept by the lesson delete, with its files")
	void aLockedItemIsRefusedByTheItemDeleteAndKeptByTheLessonDeleteWithItsFiles() {
		// given a logged-in student "Anna Smith" and a student "Boris" assigned to the course "English B1" (instruction "en", target "en") of teacher A
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna Smith", "anna@example.com");
		UUID anna = open.student();
		UUID boris = anotherVoiceStudent(open, "Boris", "boris@example.com");
		// and the lesson "Greetings" open for both holding the gap-fill items "Cats", "Dogs" and "Fish" and the voice-recording items "Скажи привет" and "Say bye"
		UUID cats = createGapFillItem(teacher, open.part(), "Cats", 1, 1, gap("cat"));
		UUID dogs = createGapFillItem(teacher, open.part(), "Dogs", 2, 1, gap("dog"));
		UUID fish = createGapFillItem(teacher, open.part(), "Fish", 3, 1, gap("fish"));
		UUID sayHello = createItem(teacher, open.part(), "voice-recording", VOICE_PAYLOAD, 4, "Скажи привет");
		UUID sayBye = createItem(teacher, open.part(), "voice-recording", VOICE_PAYLOAD, 5, "Say bye");
		// and Anna's answers to all four (Fish unanswered), the voice answers with the files F1 and F2, and Boris's answers to the same items
		createAnswer(anna, cats, "correct", "[\"cat\"]");
		createAnswer(anna, dogs, "correct", "[\"dog\"]");
		Row f1 = files().linkedFile(anna, teacher, sayHello, RecordingFixtures.webm(1000));
		Row f2 = files().linkedFile(anna, teacher, sayBye, RecordingFixtures.webm(1000));
		createAnswer(boris, cats, "correct", "[\"cat\"]");
		createAnswer(boris, dogs, "correct", "[\"dog\"]");
		files().linkedFile(boris, teacher, sayHello, RecordingFixtures.webm(1000));
		files().linkedFile(boris, teacher, sayBye, RecordingFixtures.webm(1000));
		// and homework of Anna with the statuses and states of the scenario
		Instant now = Instant.now(clock);
		createHomework(teacher, open.course(), anna, null, null, null, "on review", now, cats, sayHello);
		UUID returned = createHomework(teacher, open.course(), anna, null, null, null, "returned", now, sayBye);
		setItemState(returned, sayBye, "redo");
		createHomework(teacher, open.course(), anna, null, null, null, "on review", now, fish);
		// and a lesson "Shut" closed for her holding an answered item of an on review homework of hers
		UUID shut = createLesson(teacher, open.course(), "Shut", 2);
		UUID shutItem = createGapFillItem(teacher, createPart(teacher, shut, "Part", 1), "Door", 1, 1, gap("door"));
		createAnswer(anna, shutItem, "correct", "[\"door\"]");
		createHomework(teacher, open.course(), anna, null, null, null, "on review", now, shutItem);
		TestClient client = loggedInAs("anna@example.com");
		List<String> lockedBefore = List.of(rowState(anna, cats), rowState(anna, sayHello), rowState(anna, shutItem));
		List<String> borisBefore = List.of(rowState(boris, cats), rowState(boris, dogs), rowState(boris, sayHello),
				rowState(boris, sayBye));
		List<AnswerFiles.Link> f1Links = files().links().stream()
				.filter(link -> link.mediaId().equals(f1.id()))
				.toList();

		// when Anna sends the item DELETE for "Cats", "Скажи привет", "Fish", the item of "Shut" and "Dogs", and then the lesson DELETE for "Greetings"
		Response deleteCats = restartItem(client, open.course(), open.lesson(), cats);
		Response deleteHello = restartItem(client, open.course(), open.lesson(), sayHello);
		Response deleteFish = restartItem(client, open.course(), open.lesson(), fish);
		Response deleteShut = restartItem(client, open.course(), shut, shutItem);
		Response deleteDogs = restartItem(client, open.course(), open.lesson(), dogs);
		Response deleteLesson = restartLesson(client, open.course(), open.lesson());

		// then the first three are 409 HOMEWORK_LOCKED with no errors property and change nothing
		assertLocked(deleteCats);
		assertLocked(deleteHello);
		assertLocked(deleteFish);
		// and the item of "Shut" is 404 NOT_FOUND, "Dogs" is 204, and the lesson delete is 204
		assertNotFoundResponse(deleteShut);
		assertNoContent(deleteDogs);
		assertNoContent(deleteLesson);
		// and Anna has the rows of "Cats" and "Скажи привет" with the link and the file F1 unchanged and the answer of "Shut"
		assertEquals(lockedBefore, List.of(rowState(anna, cats), rowState(anna, sayHello), rowState(anna, shutItem)));
		assertEquals(f1Links, files().links().stream().filter(link -> link.mediaId().equals(f1.id())).toList());
		assertTrue(files().rowExists(f1.id()));
		// and no row, link or file for "Dogs" and "Say bye"
		assertNull(readAnswer(anna, dogs));
		assertNull(readAnswer(anna, sayBye));
		assertEquals(0, files().linkCount(f2.id()));
		assertFalse(files().rowExists(f2.id()));
		// and Boris's four rows are unchanged
		assertEquals(borisBefore,
				List.of(rowState(boris, cats), rowState(boris, dogs), rowState(boris, sayHello),
						rowState(boris, sayBye)));
	}

	private String rowState(UUID student, UUID item) {
		return tableState().stream()
				.filter(line -> line.startsWith(stateKey(student, item)))
				.findFirst()
				.orElse("-");
	}

	@Test
	@DisplayName("[answers/R15-S10] A delete arriving while the ending is already in progress ends 204 or the uniform 404")
	void aDeleteArrivingWhileTheEndingIsInProgressEnds204OrTheUniform404() throws Exception {
		// given "Борис" assigned to a course of teacher A with a lesson open holding a voice item answered with a file, and the test holding a FOR SHARE lock on his lesson_access row
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		Answered boris = answeredVoiceFor(teacher, "Английский B1", "ru", "en", "Борис", "boris@example.com");
		VoiceOpen open = boris.open();

		// when teacher A removes Борис's assignment, the test sees it wait, Борис sends the item DELETE, the test sees it wait, and releases the lock
		Raced raced;
		try (HeldLock lock = new HeldLock(dataSource, LOCK_ACCESS_SHARE, open.course(), open.student(),
				open.lesson())) {
			raced = race(lock,
					new Step("the unassign", () -> {
					}, () -> boris.teacher()
							.delete("/api/teacher/courses/" + open.course() + "/students/" + open.student())),
					new Step("the delete", () -> {
					}, () -> restartItem(boris.student(), open.course(), open.lesson(), boris.item())));
		}

		// then the unassign is 204, the delete is 204 or the uniform 404 and never a 500
		Response unassign = raced.responses().get(0);
		Response deleted = raced.responses().get(1);
		assertEquals(204, unassign.statusCode(), described("the unassign", unassign));
		if (deleted.statusCode() == 404) {
			assertNotFoundResponse(deleted);
		}
		else {
			assertEquals(204, deleted.statusCode(), described("the delete", deleted));
		}
		// and no answer, lesson_access row or assignment of Борис exists, and the file row stays for media-cleanup when the restart is 404 and is removed when it is 204
		assertNothingLeft(open.student(), open.course());
		if (deleted.statusCode() == 404) {
			assertTrue(files().rowExists(boris.file().id()),
					"the unassign keeps the file row for media-cleanup (R6-S5)");
		}
		else {
			assertFalse(files().rowExists(boris.file().id()), "the restart removed the file row");
		}
		assertEquals(0, files().linkCount(boris.file().id()));
	}

	@Test
	@DisplayName("[answers/R15-S11] No answer, comment or file content reaches the log")
	void noAnswerCommentOrFileContentReachesTheLog() {
		// given "Anna Smith" with a lesson open holding the gap-fill item titled "секретныйключ" answered with ["секретныйответ"] and a voice item answered with a file, a comment "секретныйкомментарий" set by the teacher
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna Smith", "anna@example.com");
		UUID voice = voiceItem(teacher, open.part(), 1);
		UUID gapItem = createGapFillItem(teacher, open.part(), SECRET_KEY, 2, 1, gap(SECRET_KEY));
		TestClient anna = loggedInAs("anna@example.com");
		Row file = submitVoice(anna, teacher, open.student(), open.course(), open.lesson(), voice);
		createAnswer(open.student(), gapItem, "wrong", "[\"" + SECRET_ANSWER + "\"]");
		setComment(open.student(), voice, "секретныйкомментарий", now());

		try (LogCapture capture = new LogCapture()) {
			// when Anna deletes the voice answer, deletes the lesson's answers, and sends the item DELETE for an unknown item
			Response voiceDeleted = restartItem(anna, open.course(), open.lesson(), voice);
			Response lessonDeleted = restartLesson(anna, open.course(), open.lesson());
			Response unknown = restartItem(anna, open.course(), open.lesson(), UUID.randomUUID());

			// then the responses are 204, 204 and 404
			assertNoContent(voiceDeleted);
			assertNoContent(lessonDeleted);
			assertNotFoundResponse(unknown);
			// and the log holds none of the secrets and no file content
			String log = capture.text();
			for (String value : List.of(SECRET_KEY, SECRET_ANSWER, "секретныйкомментарий", file.sha256())) {
				assertFalse(log.contains(value), "The log holds " + value);
			}
		}
	}
}
