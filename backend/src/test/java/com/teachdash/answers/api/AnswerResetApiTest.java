package com.teachdash.answers.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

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
import com.teachdash.media.support.RecordingFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** answers R16: the teacher resets one own student's answers of an item or a lesson. */
class AnswerResetApiTest extends AnswerReviewApiTest {

	private static final String TEACHER_A = "a@example.com";

	/** A lesson of the course with one voice item the student has answered with a file. */
	private record AnsweredLesson(
			UUID lesson,
			UUID item,
			Row file) {
	}

	private static String resetItemPath(Object course, Object student, Object lesson, Object item) {
		return "/api/teacher/courses/" + course + "/students/" + student + "/lessons/" + lesson + "/items/" + item
				+ "/answer";
	}

	private static Response resetItem(TestClient client, Object course, Object student, Object lesson, Object item) {
		return client.delete(resetItemPath(course, student, lesson, item));
	}

	private static Response resetLesson(TestClient client, Object course, Object student, Object lesson) {
		return client.delete(teacherAnswersPath(course, student, lesson));
	}

	private static Response resetItem(Answered a, UUID item) {
		return resetItem(a.teacher(), a.open().course(), a.studentId(), a.open().lesson(), item);
	}

	private static String stateKey(UUID student, UUID item) {
		return student + "|" + item + "|";
	}

	private static List<String> without(List<String> state, UUID student, UUID... items) {
		List<String> kept = new ArrayList<>();
		for (String row : state) {
			boolean removed = false;
			for (UUID item : items) {
				removed |= row.startsWith(stateKey(student, item));
			}
			if (!removed) {
				kept.add(row);
			}
		}
		return kept;
	}

	private static List<AnswerFiles.Link> withoutLinks(List<AnswerFiles.Link> links, UUID student, UUID... items) {
		List<AnswerFiles.Link> kept = new ArrayList<>();
		for (AnswerFiles.Link link : links) {
			if (!(link.studentId().equals(student) && List.of(items).contains(link.itemId()))) {
				kept.add(link);
			}
		}
		return kept;
	}

	private static void assertNotFoundNoStore(Response response) {
		assertNotFoundResponse(response);
		response.then().header("Cache-Control", containsString("no-store"));
	}

	/** A new lesson of the course, open for the student, with a voice item answered with a file. */
	private AnsweredLesson answeredLesson(Answered a, String title, int position) {
		VoiceOpen open = a.open();
		UUID lesson = createLesson(open.teacher(), open.course(), title, position);
		UUID part = createPart(open.teacher(), lesson, "Part", 1);
		UUID item = voiceItem(open.teacher(), part, 1);
		createAccess(open.course(), open.student(), lesson);
		Row file = submitVoice(a.student(), open.teacher(), open.student(), open.course(), lesson, item);
		return new AnsweredLesson(lesson, item, file);
	}

	private void addVerdictAndComment(UUID student, UUID item) {
		setVerdict(student, item, "correct", now());
		setComment(student, item, "Good", now());
	}

	private UUID lessonOf(UUID item) {
		return jdbc
				.sql("select l.id from items i join parts p on p.id = i.part_id join lessons l on l.id = p.lesson_id "
						+ "where i.id = :item")
				.param("item", item)
				.query(UUID.class)
				.single();
	}

	@Test
	@DisplayName("[answers/R16-S1] The teacher resets one item in an open and in a closed lesson")
	void theTeacherResetsOneItemInAnOpenAndInAClosedLesson() {
		// given teacher A with "English B1", "Anna Smith", the lesson "Greetings" open and "Food" closed, each holding a voice item answered with a file, a verdict and a comment
		Answered a = answeredVoice();
		VoiceOpen open = a.open();
		AnsweredLesson food = answeredLesson(a, "Food", 2);
		addVerdictAndComment(a.studentId(), a.item());
		addVerdictAndComment(a.studentId(), food.item());
		close(a.teacher(), open.course(), a.studentId(), food.lesson()).then().statusCode(204);

		// when teacher A resets the item of "Greetings" and the item of "Food"
		Response greetings = resetItem(a, a.item());
		Response closed = resetItem(a.teacher(), open.course(), a.studentId(), food.lesson(), food.item());

		// then both responses are 204 with no body
		assertNoContent(greetings);
		assertNoContent(closed);
		// and Anna has no row, no link and no file row for either item
		assertNull(readAnswer(a.studentId(), a.item()));
		assertNull(readAnswer(a.studentId(), food.item()));
		assertEquals(List.of(), files().links());
		assertFalse(files().rowExists(a.file().id()));
		assertFalse(files().rowExists(food.file().id()));
	}

	@Test
	@DisplayName("[answers/R16-S2] The teacher resets a lesson that is open, closed or never opened")
	void theTeacherResetsALessonThatIsOpenClosedOrNeverOpened() {
		// given teacher A with "Литература 9 класс" (ru, no target), "Анна Иванова", the lessons "Сказки" open, "Басни" closed and "Поэмы" never opened
		UUID teacher = createTeacher(TEACHER_A, TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID anna = assignedStudent(teacher, course, "Анна Иванова", "anna@example.com");
		UUID tales = createLesson(teacher, course, "Сказки", 1);
		UUID fables = createLesson(teacher, course, "Басни", 2);
		UUID poems = createLesson(teacher, course, "Поэмы", 3);
		createAccess(course, anna, tales);
		createAccess(course, anna, fables);
		TestClient annaClient = loggedInAs("anna@example.com");
		List<Row> files = new ArrayList<>();
		for (UUID lesson : List.of(tales, fables)) {
			UUID part = createPart(teacher, lesson, "Часть", 1);
			UUID gapItem = createGapFillItem(teacher, part, "Кот", 1, 1, gap("кот"));
			UUID voice = voiceItem(teacher, part, 2);
			createAnswer(anna, gapItem, "correct", "[\"кот\"]");
			files.add(submitVoice(annaClient, teacher, anna, course, lesson, voice));
			setVerdict(anna, voice, "correct", now());
		}
		createGapFillItem(teacher, createPart(teacher, poems, "Часть", 1), "Дом", 1, 1, gap("дом"));
		TestClient teacherClient = loggedInAs(TEACHER_A);
		close(teacherClient, course, anna, fables).then().statusCode(204);

		// when teacher A resets "Сказки", "Басни" and "Поэмы"
		List<Response> responses = new ArrayList<>();
		for (UUID lesson : List.of(tales, fables, poems)) {
			responses.add(resetLesson(teacherClient, course, anna, lesson));
		}

		// then the three responses are 204
		for (Response response : responses) {
			assertNoContent(response);
		}
		// and Анна has no answer, no link and no file row in any of the three lessons
		assertEquals(0, countAnswers());
		assertEquals(List.of(), files().links());
		for (Row file : files) {
			assertFalse(files().rowExists(file.id()));
		}
	}

	@Test
	@DisplayName("[answers/R16-S3] 204 when nothing is stored, on a repeat, and for an answerable item with no answer")
	void noContentWhenNothingIsStoredOnARepeatAndForAnItemWithNoAnswer() {
		// given teacher A with a student, a lesson open holding a gap-fill item with no answer and a voice item answered with a file
		Open open = openGapFill("Anna Smith", "anna@example.com", gap("cat"));
		UUID voice = voiceItem(open.teacher(), open.part(), 2);
		Row file = submitVoice(loggedInAs("anna@example.com"), open.teacher(), open.student(), open.course(),
				open.lesson(), voice);
		TestClient teacher = loggedInAs(TEACHER_A);
		List<String> before = tableState();

		// when teacher A resets the gap-fill item, resets the voice item twice, and resets the lesson twice
		List<Response> responses = new ArrayList<>();
		responses.add(resetItem(teacher, open.course(), open.student(), open.lesson(), open.item()));
		boolean unchangedAfterGap = before.equals(tableState());
		responses.add(resetItem(teacher, open.course(), open.student(), open.lesson(), voice));
		List<String> afterFirstVoice = tableState();
		responses.add(resetItem(teacher, open.course(), open.student(), open.lesson(), voice));
		responses.add(resetLesson(teacher, open.course(), open.student(), open.lesson()));
		responses.add(resetLesson(teacher, open.course(), open.student(), open.lesson()));

		// then all five responses are 204 with no body
		for (Response response : responses) {
			assertNoContent(response);
		}
		// and the voice answer, its link and its file row are gone and nothing else has changed
		assertTrue(unchangedAfterGap, "the gap-fill reset changed a row");
		assertEquals(without(before, open.student(), voice), afterFirstVoice);
		assertEquals(afterFirstVoice, tableState());
		assertEquals(List.of(), files().links());
		assertFalse(files().rowExists(file.id()));
	}

	@Test
	@DisplayName("[answers/R16-S4] Other students, lessons and courses stay, and the files go by the replace rule")
	void otherStudentsLessonsAndCoursesStayAndTheFilesGoByTheReplaceRule() {
		// given the test limits (student quota 3000), teacher A with "Anna Smith" and "Boris Black" in "English B1", Anna also in "English B2", the lessons "Greetings" and "Food" open for both, each with a voice item answered by both with a file (Anna 1000 bytes, Boris 800), and Anna's answered voice item in "B2" with 1000 bytes
		UUID teacher = createTeacher(TEACHER_A, TEACHER_PASSWORD);
		VoiceOpen b1 = openVoiceLesson(teacher, "English B1", "en", "en", "Anna Smith", "anna@example.com");
		UUID anna = b1.student();
		UUID boris = anotherVoiceStudent(b1, "Boris Black", "boris@example.com");
		UUID food = createLesson(teacher, b1.course(), "Food", 2);
		UUID greetingsItem = voiceItem(teacher, b1.part(), 1);
		UUID foodItem = voiceItem(teacher, createPart(teacher, food, "Part", 1), 1);
		createAccess(b1.course(), anna, food);
		createAccess(b1.course(), boris, food);
		Row annaGreetings = files().linkedFile(anna, teacher, greetingsItem, RecordingFixtures.webm(1000));
		Row annaFood = files().linkedFile(anna, teacher, foodItem, RecordingFixtures.webm(1000));
		files().linkedFile(boris, teacher, greetingsItem, RecordingFixtures.webm(800));
		files().linkedFile(boris, teacher, foodItem, RecordingFixtures.webm(800));
		UUID b2 = createCourse(teacher, "English B2", "en", "en");
		assignCourse(b2, anna);
		UUID travel = createLesson(teacher, b2, "Travel", 1);
		UUID travelItem = voiceItem(teacher, createPart(teacher, travel, "Part", 1), 1);
		createAccess(b2, anna, travel);
		Row annaTravel = files().linkedFile(anna, teacher, travelItem, RecordingFixtures.webm(1000));
		TestClient teacherClient = loggedInAs(TEACHER_A);
		TestClient annaClient = loggedInAs("anna@example.com");
		List<String> before = tableState();
		List<AnswerFiles.Link> linksBefore = files().links();

		// when teacher A resets Anna's voice item of "Greetings", and then resets Anna's "Food" lesson
		Response item = resetItem(teacherClient, b1.course(), anna, b1.lesson(), greetingsItem);
		boolean greetingsRowGone = !files().rowExists(annaGreetings.id());
		boolean greetingsBytesGone = !files().bytesExist(annaGreetings);
		long usedAfterItem = files().usedBytes(anna);
		Response readGreetings = annaClient.get("/api/media/" + annaGreetings.id());
		List<String> afterItem = tableState();
		Response lesson = resetLesson(teacherClient, b1.course(), anna, food);

		// then both are 204
		assertNoContent(item);
		assertNoContent(lesson);
		// and Anna's rows, links and file rows of "Greetings" and "Food" are gone, and the bytes after the commit
		assertTrue(greetingsRowGone, "the file row of Greetings is gone");
		assertTrue(greetingsBytesGone, "the bytes of Greetings are gone");
		assertFalse(files().rowExists(annaFood.id()));
		assertFalse(files().bytesExist(annaFood));
		assertNull(readAnswer(anna, greetingsItem));
		assertNull(readAnswer(anna, foodItem));
		// and reading the files gives 404 and the quota is freed at once
		assertNotFoundResponse(readGreetings);
		assertEquals(2000, usedAfterItem);
		assertEquals(1000, files().usedBytes(anna));
		// and her answer in "B2" and all of Boris's rows, links and files are unchanged
		assertEquals(without(before, anna, greetingsItem, foodItem), tableState());
		assertEquals(without(before, anna, greetingsItem), afterItem);
		assertEquals(withoutLinks(linksBefore, anna, greetingsItem, foodItem), files().links());
		assertTrue(files().rowExists(annaTravel.id()));
		assertTrue(files().bytesExist(annaTravel));
		assertNotNull(readAnswer(anna, travelItem));
	}

	@Test
	@DisplayName("[answers/R16-S5] After the reset both reads show no answer and the student can answer again")
	void afterTheResetBothReadsShowNoAnswerAndTheStudentCanAnswerAgain() {
		// given "Anna Smith" with a voice item answered with a file, a verdict and a comment, and a second file of hers
		Answered a = answeredVoice();
		VoiceOpen open = a.open();
		addVerdictAndComment(a.studentId(), a.item());
		Row second = files().create(a.studentId(), open.teacher(), RecordingFixtures.webm(800));

		// when teacher A resets the item, Anna reads her results, teacher A reads her answers and unchecked list, and Anna submits the second file
		Response reset = resetItem(a, a.item());
		Response studentRead = studentReads(a.student(), open.course(), open.lesson());
		Response teacherRead = teacherReads(a.teacher(), open.course(), a.studentId(), open.lesson());
		Response unchecked = a.teacher()
				.get("/api/teacher/courses/" + open.course() + "/students/" + a.studentId() + "/answers/unchecked");
		Response submit = submitRaw(a.student(), open.course(), open.lesson(), a.item(), mediaBody(second.id()));

		// then the reset is 204
		assertNoContent(reset);
		// and both lesson reads are 200 with no entry for the item, the unchecked list is []
		okEntries(studentRead, 0);
		okEntries(teacherRead, 0);
		okEntries(unchecked, 0);
		// and the submit is 200 unchecked with a new row with no verdict and no comment
		submit.then().statusCode(200);
		assertEquals("unchecked", submit.jsonPath().getString("result"));
		assertEquals(new Verdict("unchecked", null), verdictOf(a.studentId(), a.item()));
		assertEquals(new Comment(null, null), commentOf(a.studentId(), a.item()));
		assertEquals(voiceAnswer(second), answerOf(readAnswer(a.studentId(), a.item())));
	}

	@Test
	@DisplayName("[answers/R16-S6] Another teacher's course, student, lesson or item, an unassigned or removed student, a wrong course or lesson, a non-answerable item and malformed ids are one identical 404")
	void anotherTeachersDataAndMalformedIdsAreOneIdentical404() {
		// given teacher A with "Anna" and "Вера", "English B1" (Greetings, Articles), "English B2" (Travel), teacher B with "Грамматика", "Глагол", "Борис" and the removed "Глеб", and "Гриша" of teacher A assigned to no course
		UUID teacherA = createTeacher(TEACHER_A, TEACHER_PASSWORD);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID vera = teacherStudent(teacherA, "Вера", "vera@example.com");
		UUID grisha = teacherStudent(teacherA, "Гриша", "grisha@example.com");
		UUID b1 = createCourse(teacherA, "English B1", "en", "en");
		assignCourse(b1, anna);
		UUID greetings = createLesson(teacherA, b1, "Greetings", 1);
		createAccess(b1, anna, greetings);
		UUID greetingsItem = answeredItem(teacherA, greetings, "voice-recording", VOICE_NO_TEXT, anna);
		UUID theory = createItem(teacherA, createPart(teacherA, greetings, "Notes", 2), "theory",
				allTypePayloads().get("theory"), 1, "Rule");
		UUID articles = createLesson(teacherA, b1, "Articles", 2);
		createAccess(b1, anna, articles);
		UUID articlesItem = answeredItem(teacherA, articles, "voice-recording", VOICE_NO_TEXT, anna);
		UUID b2 = createCourse(teacherA, "English B2", "en", "en");
		assignCourse(b2, anna);
		assignCourse(b2, vera);
		UUID travel = createLesson(teacherA, b2, "Travel", 1);
		createAccess(b2, anna, travel);
		UUID travelItem = answeredItem(teacherA, travel, "voice-recording", VOICE_NO_TEXT, anna);
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID boris = assignedStudent(teacherB, grammar, "Борис", "boris@example.com");
		UUID gleb = assignedStudent(teacherB, grammar, "Глеб", "gleb@example.com");
		UUID verb = createLesson(teacherB, grammar, "Глагол", 1);
		createAccess(grammar, boris, verb);
		UUID verbItem = answeredItem(teacherB, verb, "voice-recording", VOICE_NO_TEXT, boris);
		TestClient a = loggedInAs(TEACHER_A);
		TestClient b = loggedInAs("b@example.com");
		b.delete("/api/teacher/students/" + gleb).then().statusCode(204);
		Response referenceRead = teacherReads(a, grammar, anna, verb);
		List<String> before = tableState();

		// when teacher A sends the item DELETE through B's course, lesson, item and student, for "Вера" and "Greetings", for the items of other lessons and the theory item, for unknown ids, and for malformed ids in each place
		List<Object[]> items = new ArrayList<>();
		items.add(new Object[] { grammar, anna, greetings, greetingsItem });
		items.add(new Object[] { b1, anna, verb, greetingsItem });
		items.add(new Object[] { b1, anna, greetings, verbItem });
		items.add(new Object[] { b1, boris, greetings, greetingsItem });
		items.add(new Object[] { b1, vera, greetings, greetingsItem });
		items.add(new Object[] { b1, anna, greetings, travelItem });
		items.add(new Object[] { b1, anna, greetings, articlesItem });
		items.add(new Object[] { b1, anna, articles, greetingsItem });
		items.add(new Object[] { b1, anna, greetings, theory });
		items.add(new Object[] { b2, anna, greetings, greetingsItem });
		items.add(new Object[] { UUID.randomUUID(), anna, greetings, greetingsItem });
		items.add(new Object[] { b1, UUID.randomUUID(), greetings, greetingsItem });
		items.add(new Object[] { b1, anna, UUID.randomUUID(), greetingsItem });
		items.add(new Object[] { b1, anna, greetings, UUID.randomUUID() });
		items.add(new Object[] { grammar, gleb, verb, verbItem });
		items.add(new Object[] { b1, grisha, greetings, greetingsItem });
		for (String malformed : List.of("abc", "123")) {
			items.add(new Object[] { malformed, anna, greetings, greetingsItem });
			items.add(new Object[] { b1, malformed, greetings, greetingsItem });
			items.add(new Object[] { b1, anna, malformed, greetingsItem });
			items.add(new Object[] { b1, anna, greetings, malformed });
		}
		List<Response> responses = new ArrayList<>();
		for (Object[] ids : items) {
			responses.add(resetItem(a, ids[0], ids[1], ids[2], ids[3]));
		}
		// and the lesson DELETE for the same wrong courses, students and lessons
		List<Object[]> lessons = new ArrayList<>();
		lessons.add(new Object[] { grammar, anna, greetings });
		lessons.add(new Object[] { b1, anna, verb });
		lessons.add(new Object[] { b1, boris, greetings });
		lessons.add(new Object[] { b1, vera, greetings });
		lessons.add(new Object[] { b1, anna, travel });
		lessons.add(new Object[] { b2, anna, greetings });
		lessons.add(new Object[] { UUID.randomUUID(), anna, greetings });
		lessons.add(new Object[] { b1, UUID.randomUUID(), greetings });
		lessons.add(new Object[] { b1, anna, UUID.randomUUID() });
		lessons.add(new Object[] { grammar, gleb, verb });
		lessons.add(new Object[] { b1, grisha, greetings });
		for (String malformed : List.of("abc", "123")) {
			lessons.add(new Object[] { malformed, anna, greetings });
			lessons.add(new Object[] { b1, malformed, greetings });
			lessons.add(new Object[] { b1, anna, malformed });
		}
		for (Object[] ids : lessons) {
			responses.add(resetLesson(a, ids[0], ids[1], ids[2]));
		}
		// and teacher B sends both for "Борис" with A's lesson id
		responses.add(resetItem(b, grammar, boris, greetings, verbItem));
		responses.add(resetLesson(b, grammar, boris, greetings));

		// then every response is the 404 of R9-S6 with no-store, naming no title or answer, and no row has changed
		for (Response response : responses) {
			assertNotFoundNoStore(response);
			response.then()
					.body(not(containsString("Greetings")))
					.body(not(containsString("Travel")))
					.body(not(containsString("Глагол")))
					.body(not(containsString("mediaId")));
			assertEquals(bodyOf(referenceRead), bodyOf(response));
		}
		assertEquals(before, tableState());
	}

	@Test
	@DisplayName("[answers/R16-S7] A student and an admin get 403, a deactivated teacher and a visitor get 401, and the check order holds")
	void aStudentAndAnAdminGet403AVisitorAndADeactivatedTeacherGet401AndTheCheckOrderHolds() {
		// given teacher A and a student with an answered item, another student, an admin, a visitor and teacher B deactivated after login
		Answered a = answeredVoice();
		VoiceOpen open = a.open();
		anotherVoiceStudent(open, "Boris Black", "boris@example.com");
		TestClient otherStudent = loggedInAs("boris@example.com");
		TestClient admin = loggedInAdmin();
		TestClient visitor = newClient();
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		TestClient deactivated = loggedInAs("b@example.com");
		setInactive(teacherB);
		List<String> before = tableState();

		// when each of them sends both DELETE for the item and lesson and for an unknown item and lesson, and teacher A sends both for unknown ids
		List<Response> forbidden = new ArrayList<>();
		for (TestClient client : List.of(a.student(), otherStudent, admin)) {
			forbidden.addAll(allFour(client, a));
		}
		List<Response> unauthenticated = new ArrayList<>();
		for (TestClient client : List.of(visitor, deactivated)) {
			unauthenticated.addAll(allFour(client, a));
		}
		Response unknownItem = resetItem(a, UUID.randomUUID());
		Response unknownLesson = resetLesson(a.teacher(), open.course(), a.studentId(), UUID.randomUUID());

		// then the students and the admin get 403, the visitor and teacher B 401, none with an answer
		for (Response response : forbidden) {
			assertForbidden(response);
			response.then().body(not(containsString("mediaId")));
		}
		for (Response response : unauthenticated) {
			assertUnauthenticated(response);
			response.then().body(not(containsString("mediaId")));
		}
		// and teacher A gets 404 NOT_FOUND, and no row has changed
		assertNotFoundResponse(unknownItem);
		assertNotFoundResponse(unknownLesson);
		assertEquals(before, tableState());
	}

	private List<Response> allFour(TestClient client, Answered a) {
		VoiceOpen open = a.open();
		return List.of(
				resetItem(client, open.course(), a.studentId(), open.lesson(), a.item()),
				resetLesson(client, open.course(), a.studentId(), open.lesson()),
				resetItem(client, open.course(), a.studentId(), open.lesson(), UUID.randomUUID()),
				resetLesson(client, open.course(), a.studentId(), UUID.randomUUID()));
	}

	@Test
	@DisplayName("[answers/R16-S8] A submit, an unassign, a student removal, a deactivation or a close racing a reset never gives a 500")
	void anEndingOrASubmitRacingAResetNeverGivesA500() throws Exception {
		// given "Anna", "Борис" and "Вера", Anna and Борис assigned to a course of teacher A and Вера to a course of teacher B, each with a lesson open and a voice item answered with a file
		UUID teacherA = createTeacher(TEACHER_A, TEACHER_PASSWORD);
		Answered anna = answeredVoiceFor(teacherA, "English B1", "en", "en", "Anna", "anna@example.com");
		AnsweredLesson annaClose = answeredLesson(anna, "Second", 2);
		AnsweredLesson annaUnassign = answeredLesson(anna, "Third", 3);
		UUID cyril = anotherVoiceStudent(anna.open(), "Cyril", "cyril@example.com");
		submitVoice(loggedInAs("cyril@example.com"), teacherA, cyril, anna.open().course(), anna.open().lesson(),
				anna.item());
		Answered boris = answeredVoiceFor(teacherA, "Английский B2", "ru", "en", "Борис", "boris@example.com");
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		Answered vera = answeredVoiceFor(teacherB, "Грамматика", "ru", null, "Вера", "vera@example.com");
		Answered veraAsB = new Answered(vera.open(), vera.item(), vera.student(), loggedInAs("b@example.com"),
				vera.file());
		TestClient admin = loggedInAdmin();
		AnswerRow cyrilBefore = readAnswer(cyril, anna.item());
		Row again = files().create(anna.studentId(), teacherA, RecordingFixtures.webm(800));

		// when in five runs teacher A's (or B's) reset is sent and seen waiting behind the held answer lock, the other request is sent and seen waiting too, and the lock is released
		Raced submit = resetThenOther(anna, anna.item(), "the submit", () -> submitRaw(anna.student(),
				anna.open().course(), anna.open().lesson(), anna.item(), mediaBody(again.id())));
		Raced close = resetThenOther(anna, annaClose.item(), "the close",
				() -> close(anna.teacher(), anna.open().course(), anna.studentId(), annaClose.lesson()));
		Raced removal = resetThenOther(boris, boris.item(), "the removal",
				() -> boris.teacher().delete("/api/teacher/students/" + boris.studentId()));
		Raced deactivation = resetThenOther(veraAsB, vera.item(), "the deactivation",
				() -> admin.post("/api/admin/teachers/" + teacherB + "/deactivate"));
		Raced unassign = resetThenOther(anna, annaUnassign.item(), "the unassign", () -> anna.teacher()
				.delete("/api/teacher/courses/" + anna.open().course() + "/students/" + anna.studentId()));

		// then in each run the reset is 204 and the other request is its normal outcome, 200 for the submit and 204 for the endings
		assertEquals(204, submit.responses().get(0).statusCode(), described("the reset", submit.responses().get(0)));
		assertEquals(200, submit.responses().get(1).statusCode(), described("the submit", submit.responses().get(1)));
		for (Raced raced : List.of(close, removal, deactivation, unassign)) {
			Response reset = raced.responses().get(0);
			Response ending = raced.responses().get(1);
			assertAll(
					() -> assertEquals(204, reset.statusCode(), described("the reset", reset)),
					() -> assertEquals(204, ending.statusCode(), described("the ending", ending)));
		}
		// and the submit wrote a fresh row after the reset with the new file only
		assertEquals(voiceAnswer(again), answerOf(readAnswer(anna.studentId(), anna.item())));
		assertFalse(files().rowExists(anna.file().id()));
		// and the ended students have no answer, link or file row
		assertNothingLeft(boris.studentId(), boris.open().course());
		assertNothingLeft(vera.studentId(), vera.open().course());
		assertNull(readAnswer(anna.studentId(), annaClose.item()));
		assertNull(readAnswer(anna.studentId(), annaUnassign.item()));
		for (Row file : List.of(annaClose.file(), annaUnassign.file(), boris.file(), vera.file())) {
			assertFalse(files().rowExists(file.id()), "the file row of a reset answer is gone");
			assertEquals(0, files().linkCount(file.id()));
		}
		// and other students' answers are unchanged
		assertEquals(cyrilBefore, readAnswer(cyril, anna.item()));
	}

	private Raced resetThenOther(Answered a, UUID item, String otherName, Callable<Response> other) throws Exception {
		try (HeldLock lock = new HeldLock(dataSource, LOCK_ANSWER, a.studentId(), item)) {
			return race(lock,
					new Step("the reset", () -> {
					}, () -> resetItem(a.teacher(), a.open().course(), a.studentId(), lessonOf(item), item)),
					new Step(otherName, () -> {
					}, other));
		}
	}

	@Test
	@DisplayName("[answers/R16-S9] A reset arriving while the ending is already in progress ends 204 or the uniform 404")
	void aResetArrivingWhileTheEndingIsInProgressEnds204OrTheUniform404() throws Exception {
		// given "Борис" assigned to a course of teacher A with a lesson open holding a voice item answered with a file, and the test holding a FOR SHARE lock on his lesson_access row
		UUID teacher = createTeacher(TEACHER_A, TEACHER_PASSWORD);
		Answered boris = answeredVoiceFor(teacher, "Английский B1", "ru", "en", "Борис", "boris@example.com");
		VoiceOpen open = boris.open();

		// when teacher A removes Борис's assignment, the test sees it wait, teacher A sends the item reset, the test sees it wait, and releases the lock
		Raced raced;
		try (HeldLock lock = new HeldLock(dataSource,
				"select 1 from lesson_access where course_id = ? and student_id = ? and lesson_id = ? for share",
				open.course(), open.student(), open.lesson())) {
			raced = race(lock,
					new Step("the unassign", () -> {
					}, () -> boris.teacher()
							.delete("/api/teacher/courses/" + open.course() + "/students/" + open.student())),
					new Step("the reset", () -> {
					}, () -> resetItem(boris, boris.item())));
		}

		// then the unassign is 204, the reset is 204 or the uniform 404 and never a 500
		Response unassign = raced.responses().get(0);
		Response reset = raced.responses().get(1);
		assertEquals(204, unassign.statusCode(), described("the unassign", unassign));
		if (reset.statusCode() == 404) {
			assertNotFoundResponse(reset);
		}
		else {
			assertEquals(204, reset.statusCode(), described("the reset", reset));
		}
		// and no answer, file row or assignment of Борис exists
		assertNothingLeft(open.student(), open.course());
		assertFalse(files().rowExists(boris.file().id()));
		assertEquals(0, files().linkCount(boris.file().id()));
	}

	@Test
	@DisplayName("[answers/R16-S10] No answer, comment or file content reaches the log")
	void noAnswerCommentOrFileContentReachesTheLog() {
		// given teacher A with a student, a lesson open holding the gap-fill item titled "секретныйключ" answered with ["секретныйответ"] and a voice item answered with a file, a comment "секретныйкомментарий" on it
		UUID teacher = createTeacher(TEACHER_A, TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna Smith", "anna@example.com");
		UUID voice = voiceItem(teacher, open.part(), 1);
		UUID gapItem = createGapFillItem(teacher, open.part(), SECRET_KEY, 2, 1, gap(SECRET_KEY));
		Row file = submitVoice(loggedInAs("anna@example.com"), teacher, open.student(), open.course(), open.lesson(),
				voice);
		createAnswer(open.student(), gapItem, "wrong", "[\"" + SECRET_ANSWER + "\"]");
		setComment(open.student(), voice, "секретныйкомментарий", now());
		TestClient teacherClient = loggedInAs(TEACHER_A);

		try (LogCapture capture = new LogCapture()) {
			// when teacher A resets the voice item, resets the lesson, and resets an unknown item id
			Response voiceReset = resetItem(teacherClient, open.course(), open.student(), open.lesson(), voice);
			Response lessonReset = resetLesson(teacherClient, open.course(), open.student(), open.lesson());
			Response unknown = resetItem(teacherClient, open.course(), open.student(), open.lesson(),
					UUID.randomUUID());

			// then the responses are 204, 204 and 404
			assertNoContent(voiceReset);
			assertNoContent(lessonReset);
			assertNotFoundResponse(unknown);
			// and the log holds none of the secrets and no file content
			String log = capture.text();
			for (String value : List.of(SECRET_KEY, SECRET_ANSWER, "секретныйкомментарий", file.sha256())) {
				assertFalse(log.contains(value), "The log holds " + value);
			}
		}
	}
}
