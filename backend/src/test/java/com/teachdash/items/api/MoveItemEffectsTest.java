package com.teachdash.items.api;

import static com.teachdash.items.support.MoveRequests.targetBody;
import static com.teachdash.items.support.MoveRequests.path;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import javax.sql.DataSource;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

import com.teachdash.answers.support.HeldLock;
import com.teachdash.homework.support.HomeworkApiTest;
import com.teachdash.media.support.AnswerFiles.Link;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.media.support.PhotoFixtures;
import com.teachdash.media.support.RecordingFixtures;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

/** items R11: what a move does to the answers and the homework of the item. */
class MoveItemEffectsTest extends HomeworkApiTest {

	@Autowired
	private DataSource dataSource;

	private record Where(
			UUID course,
			UUID lesson,
			UUID part) {
	}

	private Response move(TestClient client, Where source, UUID item, Where target) {
		return client.post(path(source.course(), source.lesson(), source.part(), item),
				targetBody(target.course(), target.lesson(), target.part(), 1));
	}

	/** The stored answer rows as JSON text, by "student|item". */
	private Map<String, String> answerRows() {
		Map<String, String> rows = new HashMap<>();
		jdbc.sql("select student_id || '|' || item_id as k, to_jsonb(a)::text as v from answers a")
				.query((rs, i) -> rows.put(rs.getString("k"), rs.getString("v")))
				.list();
		return rows;
	}

	private List<UUID> itemIdsIn(UUID partId) {
		return jdbc.sql("select id from items where part_id = :part order by position")
				.param("part", partId)
				.query(UUID.class)
				.list();
	}

	private List<String> accessRows() {
		return jdbc.sql("select to_jsonb(l)::text from lesson_access l order by student_id, lesson_id")
				.query(String.class)
				.list();
	}

	private void setVerdict(UUID student, UUID item) {
		jdbc.sql("""
				update answers
				set result = 'correct', checked_at = :now, comment_text = 'Well done', commented_at = :now
				where student_id = :student and item_id = :item
				""")
				.param("now", Timestamp.from(Instant.now(clock)))
				.param("student", student)
				.param("item", item)
				.update();
	}

	private UUID homework(UUID teacher, UUID course, UUID student, String status, UUID... items) {
		return createHomework(teacher, course, student, null, null, null, status, Instant.now(clock), items);
	}

	private void answerGap(UUID student, UUID item) {
		createAnswer(student, item, "correct", "[\"went\"]");
	}

	private void assertAnswerAndFileGone(UUID student, UUID item, Row file) {
		assertNull(readAnswer(student, item));
		assertFalse(files().links().stream().anyMatch(link -> link.mediaId().equals(file.id())));
		assertFalse(files().rowExists(file.id()));
		assertFalse(files().bytesExist(file));
	}

	@Test
	@DisplayName("[items/R11-S1] A move inside one lesson keeps the answers and the homework")
	void aMoveInsideOneLessonKeepsTheAnswersAndTheHomework() {
		// given a logged-in teacher A with the student "Anna" assigned to the course "English B1", the lesson "Present Simple" open for her with the parts "Warm-up" (the photo-answer item "One" answered by Anna with a photo and its file) and "Reading" (the item "Two"), and a homework of Anna holding "One"
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID reading = createPart(teacher, open.lesson(), "Reading", 2);
		UUID one = photoItem(teacher, open.part(), 1, 3);
		createGapFillItem(teacher, reading, "Two", 1, 1, gap("went"));
		Row photo = files().linkedImages(open.student(), teacher, one, PhotoFixtures.png(300)).get(0);
		setVerdict(open.student(), one);
		UUID homework = createHomework(teacher, open.course(), open.student(), one);
		TestClient client = loggedInAs("a@example.com");
		var answersBefore = answerRows();
		var linksBefore = files().links();
		var homeworkItemsBefore = readHomeworkItems(homework);

		// when teacher A moves "One" to "Reading" at position 1
		var response = move(client, new Where(open.course(), open.lesson(), open.part()), one,
				new Where(open.course(), open.lesson(), reading));

		// then the response is 200
		response.then().statusCode(200);
		// and Anna's answer to "One" still exists with its verdict, comments and media link and its file
		assertEquals(answersBefore, answerRows());
		assertEquals(linksBefore, files().links());
		assertEquals(List.of(new Link(open.student(), one, photo.id())), files().links());
		assertTrue(files().rowExists(photo.id()));
		assertTrue(files().bytesExist(photo));
		// and her homework still holds "One" with its position, and the answer's course_id is unchanged
		assertEquals(homeworkItemsBefore, readHomeworkItems(homework));
		assertEquals(open.course(), readAnswer(open.student(), one).courseId());
	}

	@Test
	@DisplayName("[items/R11-S2] A move to another lesson of the same course deletes the answers of every student")
	void aMoveToAnotherLessonOfTheSameCourseDeletesTheAnswersOfEveryStudent() {
		// given a logged-in teacher A with the students "Anna" (lesson "Падежи" open) and "Борис" (the lesson closed after answering) assigned to the course "Литература 9 класс" with the lessons "Падежи" (part holding the photo-answer item "Один" and the gap-fill item "Два", both answered by both students, "Один" with a photo and its file for Anna) and "Слова" (part "Новые" holding "Три")
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen anna = openVoiceLesson(teacher, "Литература 9 класс", "ru", null, "Anna", "anna@example.com");
		UUID boris = assignedStudent(teacher, anna.course(), "Борис", "boris@example.com");
		UUID words = createLesson(teacher, anna.course(), "Слова", 2);
		UUID fresh = createPart(teacher, words, "Новые", 1);
		createAccess(anna.course(), anna.student(), words);
		UUID odin = photoItem(teacher, anna.part(), 1, 3);
		UUID dva = createGapFillItem(teacher, anna.part(), "Два", 2, 1, gap("went"));
		UUID tri = createGapFillItem(teacher, fresh, "Три", 1, 1, gap("went"));
		Row photo = files().linkedImages(anna.student(), teacher, odin, PhotoFixtures.png(300)).get(0);
		createAnswer(boris, odin, "unchecked", "{\"mediaIds\": []}");
		answerGap(anna.student(), dva);
		answerGap(boris, dva);
		answerGap(anna.student(), tri);
		// and a student "Вера" of teacher B assigned to a course with an answer
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		VoiceOpen vera = openVoiceLesson(teacherB, "Грамматика", "ru", null, "Вера", "vera@example.com");
		UUID veraItem = voiceItem(teacherB, vera.part(), 1);
		Row veraFile = files().linkedFile(vera.student(), teacherB, veraItem, RecordingFixtures.webm(300));
		TestClient client = loggedInAs("a@example.com");
		var answersBefore = answerRows();
		var accessBefore = accessRows();

		// when teacher A moves "Один" to "Слова", "Новые"
		var response = move(client, new Where(anna.course(), anna.lesson(), anna.part()), odin,
				new Where(anna.course(), words, fresh));

		// then the response is 200
		response.then().statusCode(200);
		// and the answers of Anna and "Борис" to "Один" are gone, with the answer media link rows and the media file
		assertAnswerAndFileGone(anna.student(), odin, photo);
		assertNull(readAnswer(boris, odin));
		// and their answers to "Два" and "Три" are unchanged, as are "Вера"'s answer and the lesson access rows of both students
		Map<String, String> expected = new HashMap<>(answersBefore);
		expected.remove(anna.student() + "|" + odin);
		expected.remove(boris + "|" + odin);
		assertEquals(expected, answerRows());
		assertEquals(List.of(new Link(vera.student(), veraItem, veraFile.id())), files().links());
		assertTrue(files().rowExists(veraFile.id()));
		assertEquals(accessBefore, accessRows());
	}

	@Test
	@DisplayName("[items/R11-S3] A move to a lesson of another course deletes the answers")
	void aMoveToALessonOfAnotherCourseDeletesTheAnswers() {
		// given a logged-in teacher A with the student "Anna" assigned to the courses "English B1" and "English B2", each with a lesson open for her and a part, the part of "English B1" holding the photo-answer item "One" and the gap-fill item "Two", both answered by Anna, "One" with a photo and its file, and the part of "English B2" holding the item "Three" answered by Anna
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen b1 = openVoiceLesson(teacher, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID anna = b1.student();
		UUID b2Course = createCourse(teacher, "English B2", "en", "en");
		UUID b2Lesson = createLesson(teacher, b2Course, "Past Simple", 1);
		UUID b2Part = createPart(teacher, b2Lesson, "Warm-up", 1);
		Where b2 = new Where(b2Course, b2Lesson, b2Part);
		assignCourse(b2Course, anna);
		createAccess(b2Course, anna, b2Lesson);
		UUID one = photoItem(teacher, b1.part(), 1, 3);
		UUID two = createGapFillItem(teacher, b1.part(), "Two", 2, 1, gap("went"));
		UUID three = createGapFillItem(teacher, b2Part, "Three", 1, 1, gap("went"));
		Row photo = files().linkedImages(anna, teacher, one, PhotoFixtures.png(300)).get(0);
		answerGap(anna, two);
		answerGap(anna, three);
		TestClient client = loggedInAs("a@example.com");
		TestClient student = loggedInAs("anna@example.com");
		var answersBefore = answerRows();

		// when teacher A moves "One" to the part of "English B2" at position 1
		var response = move(client, new Where(b1.course(), b1.lesson(), b1.part()), one,
				b2);

		// then the response is 200, Anna's answer to "One" and its media links and file are gone
		response.then().statusCode(200);
		assertAnswerAndFileGone(anna, one, photo);
		// and her answers to "Two" and "Three" are unchanged
		Map<String, String> expected = new HashMap<>(answersBefore);
		expected.remove(anna + "|" + one);
		assertEquals(expected, answerRows());
		// and Anna reads "One" in "English B2" as not answered
		JsonNode entries = okEntries(studentReads(student, b2Course, b2Lesson), 1);
		assertEquals(three.toString(), entries.get(0).get("itemId").asString());
	}

	@Test
	@DisplayName("[items/R11-S4] A move to another lesson removes the item from every homework and deletes a homework left empty")
	void aMoveToAnotherLessonRemovesTheItemFromEveryHomeworkAndDeletesAHomeworkLeftEmpty() {
		// given a logged-in teacher A with the students "Anna" and "Boris" assigned to a course, the lesson "Verbs" open for both holding the items "One" and "Two", the lesson "Nouns" with a part
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID anna = open.student();
		UUID boris = anotherVoiceStudent(open, "Boris", "boris@example.com");
		UUID nouns = createLesson(teacher, open.course(), "Nouns", 2);
		UUID nounsPart = createPart(teacher, nouns, "Nouns part", 1);
		UUID one = createGapFillItem(teacher, open.part(), "One", 1, 1, gap("went"));
		UUID two = createGapFillItem(teacher, open.part(), "Two", 2, 1, gap("went"));
		// and a homework of Anna in the status "new" holding "One" and "Two", a homework of Anna in the status "returned" holding "One", a homework of Boris in the status "on review" holding "One", a homework of Boris in the status "completed" holding "One" and "Two", and a homework of Boris holding only "Two"
		UUID annaNew = homework(teacher, open.course(), anna, "new", one, two);
		UUID annaReturned = homework(teacher, open.course(), anna, "returned", one);
		UUID borisReview = homework(teacher, open.course(), boris, "on review", one);
		UUID borisCompleted = homework(teacher, open.course(), boris, "completed", one, two);
		UUID borisTwo = homework(teacher, open.course(), boris, "new", two);
		TestClient client = loggedInAs("a@example.com");
		var annaNewBefore = readHomework(annaNew);
		var borisCompletedBefore = readHomework(borisCompleted);
		var borisTwoBefore = readHomework(borisTwo);
		var borisTwoItemsBefore = readHomeworkItems(borisTwo);

		// when teacher A moves "One" to the lesson "Nouns"
		var response = move(client, new Where(open.course(), open.lesson(), open.part()), one,
				new Where(open.course(), nouns, nounsPart));

		// then the response is 200
		response.then().statusCode(200);
		// and the homework of Anna "new" holds "Two" only, the homework of Boris "completed" holds "Two" only
		assertEquals(List.of(two), homeworkItemIds(annaNew));
		assertEquals(List.of(two), homeworkItemIds(borisCompleted));
		// and the "returned" homework of Anna and the "on review" homework of Boris and their item rows are gone
		assertNull(readHomework(annaReturned));
		assertNull(readHomework(borisReview));
		assertEquals(List.of(), readHomeworkItems(annaReturned));
		assertEquals(List.of(), readHomeworkItems(borisReview));
		// and Boris's homework holding only "Two" is unchanged, and the statuses and updated_at of the remaining homework are unchanged
		assertEquals(borisTwoBefore, readHomework(borisTwo));
		assertEquals(borisTwoItemsBefore, readHomeworkItems(borisTwo));
		assertEquals(annaNewBefore, readHomework(annaNew));
		assertEquals(borisCompletedBefore, readHomework(borisCompleted));
	}

	@Test
	@DisplayName("[items/R11-S7] A submit racing a move to another lesson ends without deadlock and with no answer to the moved item")
	void aSubmitRacingAMoveToAnotherLessonEndsWithoutDeadlockAndWithNoAnswerToTheMovedItem() throws Exception {
		// given a logged-in teacher A with the student "Anna" assigned to a course, the lesson "Verbs" open for her holding the gap-fill item "One", the lesson "Nouns" with a part, and "One" unanswered
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID nouns = createLesson(teacher, open.course(), "Nouns", 2);
		UUID nounsPart = createPart(teacher, nouns, "Nouns part", 1);
		TestClient teacherClient = loggedInAs("a@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		List<UUID> items = new ArrayList<>();
		for (int i = 1; i <= 10; i++) {
			items.add(createGapFillItem(teacher, open.part(), "Item " + i, i, 1, gap("went")));
		}

		// when Anna submits an answer to "One" and teacher A moves "One" to "Nouns" at the same time, repeated for 10 fresh items
		List<Response> moves = new ArrayList<>();
		List<Response> submits = new ArrayList<>();
		for (UUID item : items) {
			TestClient mover = teacherClient.snapshot();
			TestClient submitter = annaClient.snapshot();
			List<Callable<Response>> pair = List.of(
					() -> move(mover, new Where(open.course(), open.lesson(), open.part()), item,
							new Where(open.course(), nouns, nounsPart)),
					() -> submit(submitter, open.course(), open.lesson(), item, "went"));
			List<Response> results = Parallel.run(pair);
			moves.add(results.get(0));
			submits.add(results.get(1));
		}

		// then no response is a server error, each move is 200
		for (Response response : moves) {
			response.then().statusCode(200);
		}
		// and each submit is a success or a 404 NOT_FOUND (the item left the lesson)
		for (Response response : submits) {
			int status = response.statusCode();
			assertTrue(status == 200 || status == 404, response.asString());
			if (status == 404) {
				response.then().body("code", equalTo("NOT_FOUND"));
			}
		}
		// and after all requests no answer row of any moved item exists
		assertEquals(0, countAnswers());
		// and every moved item is in "Nouns part" and none is left in "Verbs"
		assertEquals(Set.copyOf(items), Set.copyOf(itemIdsIn(nounsPart)));
		assertEquals(List.of(), itemIdsIn(open.part()));
	}

	@Test
	@DisplayName("[items/R11-S9] A first answer in flight when a move to another lesson starts is removed by the move")
	void aFirstAnswerInFlightWhenAMoveToAnotherLessonStartsIsRemovedByTheMove() throws Exception {
		// given a logged-in teacher A with the student "Anna" assigned to a course, the lesson "Verbs" open for her holding the gap-fill item "One" with no answer, and the lesson "Nouns" with a part
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID nouns = createLesson(teacher, open.course(), "Nouns", 2);
		UUID nounsPart = createPart(teacher, nouns, "Nouns part", 1);
		UUID one = createGapFillItem(teacher, open.part(), "One", 1, 1, gap("went"));
		TestClient client = loggedInAs("a@example.com");
		ExecutorService pool = Executors.newSingleThreadExecutor();

		try (HeldLock answerInFlight = new HeldLock(dataSource, "select 1 from items where id = ? for key share",
				one)) {
			// when a transaction of Anna's first answer to "One" has locked the item as the answer submit does and inserted the answer but not committed
			answerInFlight.execute("""
					insert into answers (student_id, item_id, course_id, item_type, result, answer, item_version,
					                     item_snapshot, submitted_at)
					select ?, i.id, ?, i.type, 'correct', cast('["went"]' as jsonb), i.version,
					       jsonb_build_object('type', i.type, 'title', i.title, 'payload', i.payload), now()
					from items i
					where i.id = ?
					""", open.student(), open.course(), one);
			// and teacher A moves "One" to "Nouns"
			Future<Response> move = pool.submit(
					() -> move(client, new Where(open.course(), open.lesson(), open.part()), one,
							new Where(open.course(), nouns, nounsPart)));
			Set<Integer> waiting = new HashSet<>();
			answerInFlight.awaitNewWaiter(jdbc, waiting, "the move", move);

			// then the move does not finish while that transaction is open
			assertThrows(TimeoutException.class, () -> move.get(500, TimeUnit.MILLISECONDS));
			assertEquals(List.of(one), itemIdsIn(open.part()));
			// and after it commits the move is 200
			answerInFlight.commit();
			move.get(30, TimeUnit.SECONDS).then().statusCode(200);
			// and no answer row of "One" exists
			assertEquals(0, countAnswers());
			assertEquals(List.of(one), itemIdsIn(nounsPart));
		}
		finally {
			pool.shutdownNow();
		}
	}

	@Test
	@DisplayName("[items/R11-S8] Other teachers' content and answers are not touched by a move")
	void otherTeachersContentAndAnswersAreNotTouchedByAMove() {
		// given teacher A with the student "Anna" and the answered item "One" in the lesson "Verbs", the lesson "Nouns" with a part
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacherA, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID nouns = createLesson(teacherA, open.course(), "Nouns", 2);
		UUID nounsPart = createPart(teacherA, nouns, "Nouns part", 1);
		UUID one = createGapFillItem(teacherA, open.part(), "One", 1, 1, gap("went"));
		answerGap(open.student(), one);
		// and teacher B with a student "Вера" with an answered item "Вопрос" and a homework holding it
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		VoiceOpen vera = openVoiceLesson(teacherB, "Грамматика", "en", "en", "Вера", "vera@example.com");
		UUID target = createPart(teacherB, vera.lesson(), "Target", 2);
		UUID question = createGapFillItem(teacherB, vera.part(), "Вопрос", 1, 1, gap("went"));
		answerGap(vera.student(), question);
		UUID veraHomework = createHomework(teacherB, vera.course(), vera.student(), question);
		TestClient clientA = loggedInAs("a@example.com");
		TestClient clientB = loggedInAs("b@example.com");
		var veraAnswerBefore = answerRows().get(vera.student() + "|" + question);
		var veraHomeworkBefore = readHomework(veraHomework);
		var veraHomeworkItemsBefore = readHomeworkItems(veraHomework);

		// when teacher B moves "One" (teacher A's item) under teacher B's own session, and then teacher A moves "One" to "Nouns"
		var foreign = move(clientB, new Where(open.course(), open.lesson(), open.part()), one,
				new Where(vera.course(), vera.lesson(), target));
		var answersAfterForeign = answerRows();
		UUID partAfterForeign = readItem(one).partId();
		var own = move(clientA, new Where(open.course(), open.lesson(), open.part()), one,
				new Where(open.course(), nouns, nounsPart));

		// then teacher B's move is 404 NOT_FOUND and changes nothing
		foreign.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
		assertEquals(open.part(), partAfterForeign);
		assertTrue(answersAfterForeign.containsKey(open.student() + "|" + one));
		// and teacher A's is 200
		own.then().statusCode(200);
		// and "Вера"'s answer to "Вопрос" and her homework are unchanged
		assertEquals(veraAnswerBefore, answerRows().get(vera.student() + "|" + question));
		assertEquals(veraHomeworkBefore, readHomework(veraHomework));
		assertEquals(veraHomeworkItemsBefore, readHomeworkItems(veraHomework));
	}
}
