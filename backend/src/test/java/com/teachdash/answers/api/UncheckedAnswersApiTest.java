package com.teachdash.answers.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.answers.support.AnswerReviewApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** answers R14: the teacher lists the answers of one student that wait for a check. */
class UncheckedAnswersApiTest extends AnswerReviewApiTest {

	private static final Set<String> LIST_ENTRY = Set.of("lessonId", "lessonTitle", "itemId", "itemType", "itemTitle",
			"submittedAt");

	private static String uncheckedPath(Object course, Object student) {
		return "/api/teacher/courses/" + course + "/students/" + student + "/answers/unchecked";
	}

	private static Response unchecked(TestClient client, Object course, Object student) {
		return client.get(uncheckedPath(course, student));
	}

	/** A voice answer stored directly, with a file id that is not in the media store. */
	private void answerVoiceDirectly(UUID student, UUID item) {
		createAnswer(student, item, "unchecked", "{\"mediaId\": \"" + UUID.randomUUID() + "\"}");
	}

	private static void assertListEntry(JsonNode entry, UUID lesson, String lessonTitle, UUID item, String itemType,
			String itemTitle, Instant submittedAt) {
		assertEquals(LIST_ENTRY, names(entry));
		assertEquals(lesson.toString(), entry.get("lessonId").asString());
		assertEquals(lessonTitle, entry.get("lessonTitle").asString());
		assertEquals(item.toString(), entry.get("itemId").asString());
		assertEquals(itemType, entry.get("itemType").asString());
		if (itemTitle == null) {
			assertTrue(entry.get("itemTitle").isNull());
		}
		else {
			assertEquals(itemTitle, entry.get("itemTitle").asString());
		}
		assertEquals(submittedAt, submittedAt(entry));
	}

	@Test
	@DisplayName("[answers/R14-S1] The list gives the unchecked answers of one student oldest first, with the exact properties and no answer content")
	void theListGivesTheUncheckedAnswersOfOneStudentOldestFirstWithTheExactProperties() {
		// given teacher A with "English B1", Anna and Boris, "Greetings" open for Anna with "Say hello", "Cats" and "Say goodbye", "Travel" closed for Anna with "Photo of your room"
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID anna = assignedStudent(teacher, course, "Anna Smith", "anna@example.com");
		UUID boris = assignedStudent(teacher, course, "Boris Black", "boris@example.com");
		UUID greetings = createLesson(teacher, course, "Greetings", 1);
		UUID part = createPart(teacher, greetings, "Warm-up", 1);
		UUID hello = createItem(teacher, part, "voice-recording", VOICE_NO_TEXT, 1, "Say hello");
		UUID cats = createGapFillItem(teacher, part, "Cats", 2, 1, gap("cat"));
		UUID goodbye = createItem(teacher, part, "voice-recording", VOICE_NO_TEXT, 3, "Say goodbye");
		createAccess(course, anna, greetings);
		createAccess(course, boris, greetings);
		UUID travel = createLesson(teacher, course, "Travel", 2);
		UUID travelPart = createPart(teacher, travel, "Room", 1);
		UUID photo = createItem(teacher, travelPart, "photo-answer", PHOTO_PAYLOAD, 1, "Photo of your room");
		// and Anna answered the photo, "Say hello", "Cats" and "Say goodbye" a minute apart, the last with the verdict correct, and Boris answered "Say hello"
		testClock().advance(Duration.ofMinutes(1));
		Instant photoTime = now();
		createAnswer(anna, photo, "unchecked", "{\"mediaIds\": [\"" + UUID.randomUUID() + "\"]}");
		testClock().advance(Duration.ofMinutes(1));
		Instant helloTime = now();
		answerVoiceDirectly(anna, hello);
		testClock().advance(Duration.ofMinutes(1));
		createAnswer(anna, cats, "correct", "[\"cat\"]");
		testClock().advance(Duration.ofMinutes(1));
		answerVoiceDirectly(anna, goodbye);
		setVerdict(anna, goodbye, "correct", now());
		answerVoiceDirectly(boris, hello);
		TestClient teacherClient = loggedInAs("a@example.com");

		// when teacher A reads Anna's unchecked answers of the course
		Response response = unchecked(teacherClient, course, anna);

		// then the response is 200 with no-store and two entries, "Photo of your room" then "Say hello", with exactly the properties
		JsonNode entries = okEntries(response, 2);
		assertListEntry(entries.get(0), travel, "Travel", photo, "photo-answer", "Photo of your room", photoTime);
		assertListEntry(entries.get(1), greetings, "Greetings", hello, "voice-recording", "Say hello", helloTime);
		// and the response holds no file id, answer, comment or item payload and nothing of Boris
		response.then()
				.body(not(containsString("mediaId")))
				.body(not(containsString("comment")))
				.body(not(containsString("payload")))
				.body(not(containsString(boris.toString())));
	}

	@Test
	@DisplayName("[answers/R14-S2] A Russian course gives the title of the item as answered and the current lesson title, and a null item title stays null")
	void aRussianCourseGivesTheTitleAsAnsweredAndTheCurrentLessonTitleAndANullItemTitleStaysNull() {
		// given teacher A with "Литература 9 класс", "Анна Иванова" and the lesson "Сочинение" closed for her, holding "Фото тетради" and an untitled voice item, both answered
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID anna = assignedStudent(teacher, course, "Анна Иванова", "anna@example.com");
		UUID lesson = createLesson(teacher, course, "Сочинение", 1);
		UUID part = createPart(teacher, lesson, "Часть", 1);
		UUID photo = titledPhotoItem(teacher, part, 1, "Фото тетради");
		UUID voice = untitledVoiceItem(teacher, part, 2);
		testClock().advance(Duration.ofMinutes(1));
		createAnswer(anna, photo, "unchecked", "{\"mediaIds\": [\"" + UUID.randomUUID() + "\"]}");
		testClock().advance(Duration.ofMinutes(1));
		answerVoiceDirectly(anna, voice);
		TestClient teacherClient = loggedInAs("a@example.com");
		// and teacher A renamed the lesson to "Эссе" and the item "Фото тетради" to "Тетрадь"
		jdbc.sql("update lessons set title = 'Эссе' where id = :id").param("id", lesson).update();
		succeeds(teacherClient.patch(itemUrl(course, lesson, part, photo),
				editBody(1, "Тетрадь", Map.of("prompt", "Photograph your answer.", "maxPhotos", 3))));

		// when teacher A reads Анна's unchecked answers
		Response response = unchecked(teacherClient, course, anna);

		// then two entries with the lesson title "Эссе", the title "Фото тетради" for the photo item and itemTitle present and null for the voice item
		JsonNode entries = okEntries(response, 2);
		assertEquals(LIST_ENTRY, names(entries.get(0)));
		assertEquals(photo.toString(), entries.get(0).get("itemId").asString());
		assertEquals("Эссе", entries.get(0).get("lessonTitle").asString());
		assertEquals("Фото тетради", entries.get(0).get("itemTitle").asString());
		assertEquals(LIST_ENTRY, names(entries.get(1)));
		assertEquals(voice.toString(), entries.get(1).get("itemId").asString());
		assertEquals("Эссе", entries.get(1).get("lessonTitle").asString());
		assertTrue(entries.get(1).has("itemTitle"));
		assertTrue(entries.get(1).get("itemTitle").isNull());
	}

	@Test
	@DisplayName("[answers/R14-S3] An empty list is 200, a verdict removes the answer from the list and taking it back restores it, and a resubmit and other courses count as they should")
	void anEmptyListIsOkAVerdictRemovesTheAnswerAndTakingItBackRestoresIt() {
		// given teacher A with Anna and Boris assigned to "English B1" and "English B2", a lesson in each with a voice item, Anna answered B1's item and Boris both
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID anna = teacherStudent(teacher, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacher, "Boris", "boris@example.com");
		UUID b1 = createCourse(teacher, "English B1", "en", "en");
		UUID b2 = createCourse(teacher, "English B2", "en", "en");
		for (UUID course : List.of(b1, b2)) {
			assignCourse(course, anna);
			assignCourse(course, boris);
		}
		UUID lesson1 = createLesson(teacher, b1, "Greetings", 1);
		UUID item1 = createItem(teacher, createPart(teacher, lesson1, "Part", 1), "voice-recording", VOICE_NO_TEXT, 1,
				"Say hello");
		UUID lesson2 = createLesson(teacher, b2, "Travel", 1);
		UUID item2 = createItem(teacher, createPart(teacher, lesson2, "Part", 1), "voice-recording", VOICE_NO_TEXT, 1,
				"Say bye");
		createAccess(b1, anna, lesson1);
		TestClient student = loggedInAs("anna@example.com");
		submitVoice(student, teacher, anna, b1, lesson1, item1);
		answerVoiceDirectly(boris, item1);
		answerVoiceDirectly(boris, item2);
		TestClient teacherClient = loggedInAs("a@example.com");
		Instant original = readAnswer(anna, item1).submittedAt();

		// when teacher A reads B2, reads B1, sets wrong and reads, takes it back and reads, and after Anna submits again reads
		Response inB2 = unchecked(teacherClient, b2, anna);
		Response inB1 = unchecked(teacherClient, b1, anna);
		Response set = teacherClient.put(verdictPath(b1, anna, lesson1, item1),
				verdictBody("wrong", submittedAtOf(anna, item1)));
		Response afterVerdict = unchecked(teacherClient, b1, anna);
		Response back = teacherClient.delete(verdictPath(b1, anna, lesson1, item1));
		Response afterBack = unchecked(teacherClient, b1, anna);
		testClock().advance(Duration.ofMinutes(1));
		Instant later = now();
		submitVoice(student, teacher, anna, b1, lesson1, item1);
		Response afterResubmit = unchecked(teacherClient, b1, anna);

		// then the first response is 200 with [], the second has one entry, the third is [], the fourth has the entry with the original time, the fifth with the later time
		assertEquals(0, okEntries(inB2, 0).size());
		JsonNode one = okEntries(inB1, 1);
		assertListEntry(one.get(0), lesson1, "Greetings", item1, "voice-recording", "Say hello", original);
		assertNoContent(set);
		assertEquals(0, okEntries(afterVerdict, 0).size());
		assertNoContent(back);
		assertListEntry(okEntries(afterBack, 1).get(0), lesson1, "Greetings", item1, "voice-recording", "Say hello",
				original);
		assertListEntry(okEntries(afterResubmit, 1).get(0), lesson1, "Greetings", item1, "voice-recording",
				"Say hello", later);
		// and no response shows Boris's answers
		for (Response response : List.of(inB2, inB1, afterVerdict, afterBack, afterResubmit)) {
			response.then().body(not(containsString(item2.toString())));
		}
	}

	@Test
	@DisplayName("[answers/R14-S4] The list holds at most 200 entries, oldest first, ties by lesson id and item id in their lowercase text order")
	void theListHoldsAtMost200EntriesOldestFirstTiesByIdsInTextOrder() {
		// given a student with 201 unchecked voice answers in three lessons with fixed ids, all with the same submitted_at except the newest, one millisecond later
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID student = assignedStudent(teacher, course, "Anna Smith", "anna@example.com");
		List<UUID> lessons = List.of(UUID.fromString("90000000-0000-0000-0000-000000000001"),
				UUID.fromString("10000000-0000-0000-0000-000000000002"),
				UUID.fromString("a0000000-0000-0000-0000-000000000003"));
		List<UUID[]> pairs = new ArrayList<>();
		for (int l = 0; l < lessons.size(); l++) {
			insertLesson(lessons.get(l), teacher, course, l + 1);
			UUID part = createPart(teacher, lessons.get(l), "Part", 1);
			for (int k = 0; k < 67; k++) {
				long base = k % 2 == 0 ? 0x90000000L + k : 0x10000000L + k;
				UUID item = UUID.fromString(String.format("%08x-0000-0000-0000-%012x", base, l * 100 + k));
				insertItem(item, teacher, part, k + 1);
				answerVoiceDirectly(student, item);
				pairs.add(new UUID[] { lessons.get(l), item });
			}
		}
		Comparator<UUID[]> textOrder = Comparator.<UUID[], String>comparing(p -> p[0].toString())
				.thenComparing(p -> p[1].toString());
		pairs.sort(textOrder);
		UUID[] newest = pairs.get(0);
		setSubmittedAt(student, newest[1], Instant.now(clock).plusMillis(1));
		List<UUID[]> expected = new ArrayList<>(pairs.subList(1, pairs.size()));
		TestClient teacherClient = loggedInAs("a@example.com");

		// when teacher A reads the student's unchecked answers
		Response response = unchecked(teacherClient, course, student);

		// then the response is 200 with exactly 200 entries, the 200 older ones in lesson id then item id text order, and the newest not in the list
		JsonNode entries = okEntries(response, 200);
		for (int i = 0; i < expected.size(); i++) {
			assertEquals(expected.get(i)[0].toString(), entries.get(i).get("lessonId").asString(), "lesson at " + i);
			assertEquals(expected.get(i)[1].toString(), entries.get(i).get("itemId").asString(), "item at " + i);
		}
		response.then().body(not(containsString(newest[1].toString())));
	}

	private void insertLesson(UUID id, UUID teacher, UUID course, int position) {
		jdbc.sql("""
				insert into lessons (id, teacher_id, title, created_at, updated_at, course_id, position)
				values (:id, :teacher, :title, :now, :now, :course, :position)
				""")
				.param("id", id)
				.param("teacher", teacher)
				.param("title", "Lesson " + position)
				.param("now", Timestamp.from(Instant.now(clock)))
				.param("course", course)
				.param("position", position)
				.update();
	}

	private void insertItem(UUID id, UUID teacher, UUID part, int position) {
		jdbc.sql("""
				insert into items (id, teacher_id, part_id, type, title, payload, version, position, created_at, updated_at)
				values (:id, :teacher, :part, 'voice-recording', :title, cast(:payload as jsonb), 1, :position, :now, :now)
				""")
				.param("id", id)
				.param("teacher", teacher)
				.param("part", part)
				.param("title", "Item " + position)
				.param("payload", VOICE_NO_TEXT)
				.param("position", position)
				.param("now", Timestamp.from(Instant.now(clock)))
				.update();
	}

	@Test
	@DisplayName("[answers/R14-S5] Another teacher's course, an unassigned or removed student and malformed ids are one identical 404")
	void anotherTeachersCourseAnUnassignedOrRemovedStudentAndMalformedIdsAreOneIdentical404() {
		// given teacher A with "English B1" (Anna with an unchecked answer) and "English B2" (Вера assigned, Anna not), a student of A in no course, and teacher B with "Грамматика", "Борис" with an unchecked answer and the removed "Глеб"
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID vera = teacherStudent(teacherA, "Вера", "vera@example.com");
		UUID unassigned = teacherStudent(teacherA, "Unassigned", "unassigned@example.com");
		UUID b1 = createCourse(teacherA, "English B1", "en", "en");
		assignCourse(b1, anna);
		UUID greetings = createLesson(teacherA, b1, "Greetings", 1);
		answeredItem(teacherA, greetings, "voice-recording", VOICE_NO_TEXT, anna);
		UUID b2 = createCourse(teacherA, "English B2", "en", "en");
		assignCourse(b2, vera);
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID boris = assignedStudent(teacherB, grammar, "Борис", "boris@example.com");
		UUID gleb = assignedStudent(teacherB, grammar, "Глеб", "gleb@example.com");
		UUID verb = createLesson(teacherB, grammar, "Глагол", 1);
		answeredItem(teacherB, verb, "voice-recording", VOICE_NO_TEXT, boris);
		TestClient a = loggedInAs("a@example.com");
		TestClient b = loggedInAs("b@example.com");
		b.delete("/api/teacher/students/" + gleb).then().statusCode(204);
		Response referenceRead = teacherReads(a, grammar, anna, verb);

		// when teacher A reads for the other teacher's data, an unassigned student, "Глеб", unknown and malformed ids, and teacher B reads Anna through "English B1"
		List<Object[]> hidden = new ArrayList<>();
		hidden.add(new Object[] { grammar, anna });
		hidden.add(new Object[] { b1, boris });
		hidden.add(new Object[] { b2, anna });
		hidden.add(new Object[] { b1, unassigned });
		hidden.add(new Object[] { grammar, gleb });
		hidden.add(new Object[] { b1, gleb });
		hidden.add(new Object[] { UUID.randomUUID(), anna });
		hidden.add(new Object[] { b1, UUID.randomUUID() });
		for (String malformed : List.of("abc", "123")) {
			hidden.add(new Object[] { malformed, anna });
			hidden.add(new Object[] { b1, malformed });
		}
		List<Response> responses = new ArrayList<>();
		for (Object[] ids : hidden) {
			responses.add(unchecked(a, ids[0], ids[1]));
		}
		responses.add(unchecked(b, b1, anna));
		Response noAnswers = unchecked(a, b2, vera);

		// then every response is 404 NOT_FOUND with no errors property, equal bodies equal to the 404 of R9-S6, naming no title
		for (Response response : responses) {
			assertNotFoundResponse(response);
			response.then()
					.body(not(containsString("Greetings")))
					.body(not(containsString("Глагол")));
			assertEquals(bodyOf(referenceRead), bodyOf(response));
		}
		// and an assigned student with no answers in a course of the caller is 200 []
		assertEquals(0, okEntries(noAnswers, 0).size());
	}

	@Test
	@DisplayName("[answers/R14-S6] A student and an admin get 403, a deactivated teacher and a visitor get 401, and the check order holds")
	void aStudentAndAnAdminGet403AVisitorAndADeactivatedTeacherGet401AndTheCheckOrderHolds() {
		// given teacher A, a student with an unchecked answer, another student, an admin, a visitor and teacher B deactivated after login
		Answered a = answeredVoice();
		VoiceOpen open = a.open();
		anotherVoiceStudent(open, "Boris Black", "boris@example.com");
		TestClient otherStudent = loggedInAs("boris@example.com");
		TestClient admin = loggedInAdmin();
		TestClient visitor = newClient();
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		TestClient deactivated = loggedInAs("b@example.com");
		setInactive(teacherB);

		// when the student, the other student and the admin read the list of the student and of an unknown student, the visitor and teacher B the same, and teacher A reads the unknown student's
		List<Response> forbidden = new ArrayList<>();
		for (TestClient client : List.of(a.student(), otherStudent, admin)) {
			forbidden.add(unchecked(client, open.course(), a.studentId()));
			forbidden.add(unchecked(client, open.course(), UUID.randomUUID()));
		}
		List<Response> unauthenticated = new ArrayList<>();
		for (TestClient client : List.of(visitor, deactivated)) {
			unauthenticated.add(unchecked(client, open.course(), a.studentId()));
			unauthenticated.add(unchecked(client, open.course(), UUID.randomUUID()));
		}
		Response unknown = unchecked(a.teacher(), open.course(), UUID.randomUUID());

		// then the students and the admin get 403 FORBIDDEN, the visitor and teacher B 401 UNAUTHENTICATED, none with an answer or a title
		for (Response response : forbidden) {
			assertForbidden(response);
			response.then().body(not(containsString("mediaId"))).body(not(containsString("Say hello")));
		}
		for (Response response : unauthenticated) {
			assertUnauthenticated(response);
			response.then().body(not(containsString("mediaId"))).body(not(containsString("Say hello")));
		}
		// and teacher A's response is 404 NOT_FOUND
		assertNotFoundResponse(unknown);
	}
}
