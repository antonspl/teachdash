package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.common.TokenHash;
import com.teachdash.common.TokenGenerator;
import com.teachdash.sharelinks.support.RecordingFailingStorage;
import com.teachdash.sharelinks.support.ShareCopyApiTest;
import com.teachdash.support.TestClient;

/** content-sharing R8: a share copy is refused as a whole (link, lesson, target, input, language pair, limit, order). */
class ShareCopyRefusalTest extends ShareCopyApiTest {

	private UUID fullCourse(UUID teacherId, String title, String instruction, String target) {
		UUID course = createCourse(teacherId, title, instruction, target);
		for (int position = 1; position <= 100; position++) {
			createLesson(teacherId, course, "Lesson " + position, position);
		}
		return course;
	}

	@Test
	@DisplayName("[content-sharing/R8-S1] Every invalid link gives the identical 404 and writes nothing")
	void everyInvalidLinkGivesTheIdentical404AndWritesNothing() {
		// given teacher A with the course "English B1" holding the lessons "Greetings" and "Food", a course link C0 (then regenerated to C1, so C0 is old)
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		String c0 = insertCourseLink(teacherA, english);
		jdbc.sql("delete from share_links where course_id = :course").param("course", english).update();
		String c1 = insertCourseLink(teacherA, english);
		// and a lesson link L1 on "Food" (then disabled)
		String l1 = insertLessonLink(teacherA, food);
		jdbc.sql("delete from share_links where lesson_id = :lesson").param("lesson", food).update();
		// and teacher D with the course "Курс D" holding the lesson "Drinks D" and a course link C2 (D is then deactivated)
		UUID teacherD = namedTeacher("Игорь Сидоров", "d@example.com");
		UUID dCourse = createCourse(teacherD, "Курс D", "en", "en");
		UUID drinks = createLesson(teacherD, dCourse, "Drinks D", 1);
		String c2 = insertCourseLink(teacherD, dCourse);
		jdbc.sql("update users set active = false where id = :id").param("id", teacherD).update();
		// and a logged-in teacher B with a course of the same language pair
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "My English", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		String random43 = TokenGenerator.generate();
		String random64 = (TokenGenerator.generate() + TokenGenerator.generate()).substring(0, 64);
		Written before = written();

		// when teacher B copies "Greetings" with the token C0, "Food" with L1, "Drinks D" with C2, "Greetings" with a random 43-character token and with a 64-character token not stored
		List<Response> responses = List.of(
				copyShared(clientB, c0, greetings, target),
				copyShared(clientB, l1, food, target),
				copyShared(clientB, c2, drinks, target),
				copyShared(clientB, random43, greetings, target),
				copyShared(clientB, random64, greetings, target));
		Written after = written();

		// then all five responses are 404 with code NOT_FOUND, no errors property, bodies equal apart from instance
		assertEquals(5, responses.size());
		// and none contains a title, a teacher name or a language
		assertUniformNotFound(responses, "English B1", "Greetings", "Food", "Курс D", "Drinks D", "Ольга", "Игорь",
				"\"en\"", "\"ru\"");
		// and teacher B's course gains no lesson, part, item or file
		assertEquals(before, after);
		assertEquals(0, countLessons(target));
		Response valid = copyShared(clientB, c1, greetings, target);
		// and copying "Greetings" with C1 is 201
		valid.then().statusCode(201);
	}

	@Test
	@DisplayName("[content-sharing/R8-S2] A lesson not in the link is not found, at the course and lesson level")
	void aLessonNotInTheLinkIsNotFoundAtTheCourseAndLessonLevel() {
		// given teacher A with the courses "English B1" (course link C1, lesson "Greetings", lesson link G on "Food", no link on "Drinks") and "Maths" (lesson "Algebra", no link)
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		UUID drinks = createLesson(teacherA, english, "Drinks", 3);
		String c1 = insertCourseLink(teacherA, english);
		String g = insertLessonLink(teacherA, food);
		UUID maths = createCourse(teacherA, "Maths", "en", "en");
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		// and teacher B's own course "Грамматика" with the lesson "Падежи" and its own link, teacher B's course "My English"
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID grammar = createCourse(teacherB, "Грамматика", "en", "en");
		UUID cases = createLesson(teacherB, grammar, "Падежи", 1);
		insertCourseLink(teacherB, grammar);
		UUID target = createCourse(teacherB, "My English", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		Written before = written();

		// when teacher B copies into "My English" with C1 the lessons "Algebra", "Падежи" and an unknown lesson id, and with G the lessons "Greetings" and "Drinks"
		List<Response> responses = List.of(
				copyShared(clientB, c1, algebra, target),
				copyShared(clientB, c1, cases, target),
				copyShared(clientB, c1, UUID.randomUUID(), target),
				copyShared(clientB, g, greetings, target),
				copyShared(clientB, g, drinks, target));
		Written after = written();
		Response greetingsCopy = copyShared(clientB, c1, greetings, target);
		Response foodCopy = copyShared(clientB, g, food, target);

		// then all five responses are 404 with code NOT_FOUND and no errors property, equal apart from instance, naming none of the texts
		assertUniformNotFound(responses, "Algebra", "Падежи", "Грамматика", "Drinks");
		// and nothing is written
		assertEquals(before, after);
		// and copying "Greetings" with C1 and "Food" with G are 201
		greetingsCopy.then().statusCode(201);
		foodCopy.then().statusCode(201);
		assertEquals(2, countLessons(target));
	}

	@Test
	@DisplayName("[content-sharing/R8-S3] Another teacher's target course, and a target course of the owner, are not found")
	void anotherTeachersTargetCourseAndATargetCourseOfTheOwnerAreNotFound() {
		// given teacher A "Ольга Петрова" with the course "English B1" with a valid course link and the lesson "Greetings"
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		String token = insertCourseLink(teacherA, english);
		// and teacher B with the course "My English" and teacher C with the course "Course of C"
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID mine = createCourse(teacherB, "My English", "en", "en");
		UUID teacherC = namedTeacher("Вера Кузнецова", "c@example.com");
		UUID courseOfC = createCourse(teacherC, "Course of C", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		Written before = written();

		// when teacher B copies "Greetings" with the link into "Course of C", into "English B1" (teacher A's course) and into a random unknown course id
		List<Response> responses = List.of(
				copyShared(clientB, token, greetings, courseOfC),
				copyShared(clientB, token, greetings, english),
				copyShared(clientB, token, greetings, UUID.randomUUID()));
		Written after = written();
		Response own = copyShared(clientB, token, greetings, mine);

		// then all three responses are 404 with code NOT_FOUND and no errors property, naming none of the texts
		assertUniformNotFound(responses, "Course of C", "English B1", "Ольга Петрова");
		// and no lesson, part, item, media row or file is created for any teacher
		assertEquals(before, after);
		assertEquals(0, countLessons(courseOfC));
		assertEquals(1, countLessons(english));
		// and the copy into "My English" is 201
		own.then().statusCode(201);
	}

	@Test
	@DisplayName("[content-sharing/R8-S4] Only the linked lesson's own files are copied")
	void onlyTheLinkedLessonsOwnFilesAreCopied() {
		// given teacher A with the lessons "Greetings" (image file P) and "Food" (image file Q) in one course with a course link
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, course, "Greetings", 1);
		UUID greetingsPart = createPart(teacherA, greetings, "Hello", 1);
		MediaRow fileP = image(teacherA, 100, 21);
		imageItem(teacherA, greetingsPart, fileP.id(), 1);
		UUID food = createLesson(teacherA, course, "Food", 2);
		UUID foodPart = createPart(teacherA, food, "Menu", 1);
		MediaRow fileQ = image(teacherA, 110, 22);
		imageItem(teacherA, foodPart, fileQ.id(), 1);
		String token = insertCourseLink(teacherA, course);
		// and an unreferenced file U in A's library, an answer file R of a student of A
		MediaRow fileU = image(teacherA, 120, 23);
		UUID student = createUser("STUDENT", "Анна Иванова", "anna@example.com", STUDENT_PASSWORD, true);
		assignStudent(teacherA, student);
		com.teachdash.media.support.AnswerFiles.Row fileR = answerFiles().createImage(student, teacherA, bytes(130, 24),
				"image/png");
		// and a logged-in teacher B with a course of the same language pair
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "My English", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		List<String> keysBefore = storedKeys();

		// when teacher B copies "Greetings" with the link
		Response response = copyShared(clientB, token, greetings, target);

		// then the response is 201
		assertLessonCreated(response);
		var copy = readLesson(UUID.fromString(response.path("id")));
		// and teacher B owns exactly one new file with the bytes of P
		List<MediaRow> created = rowsOf(teacherB);
		assertEquals(1, created.size());
		assertEquals(fileP.sha256(), created.get(0).sha256());
		// and no copy of Q, U or R exists in B's library or storage
		for (String otherSha : List.of(fileQ.sha256(), fileU.sha256(), fileR.sha256())) {
			assertEquals(0, created.stream().filter(row -> row.sha256().equals(otherSha)).count());
		}
		List<String> keysAfter = storedKeys();
		assertEquals(keysBefore.size() + 1, keysAfter.size());
		assertTrue(keysAfter.contains(created.get(0).storageKey()));
		// and no payload id or item_media row of the copy equals Q, U or R
		Set<UUID> copyIds = new java.util.HashSet<>();
		copy.items().forEach(item -> {
			copyIds.addAll(payloadIds(item.payload()));
			copyIds.addAll(itemMediaIds(item.id()));
		});
		assertEquals(Set.of(created.get(0).id()), copyIds);
		// and the items of "Food" and of every other lesson of A are not in B's course
		assertEquals(1, countLessons(target));
		assertEquals(1, copy.items().size());
		assertEquals(1, jdbc.sql("select count(*) from items where teacher_id = :teacher").param("teacher", teacherB)
				.query(Long.class).single());
	}

	@Test
	@DisplayName("[content-sharing/R8-S14] A reference to a file that is not the owner's library file refuses the copy")
	void aReferenceToAFileThatIsNotTheOwnersLibraryFileRefusesTheCopy() {
		// given teacher A with the lesson "Greetings" with an image item (file P) and a second image item whose payload and item_media row refer to teacher C's file X
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID teacherC = namedTeacher("Вера Кузнецова", "c@example.com");
		MediaRow fileX = image(teacherC, 90, 31);
		MediaRow fileP = image(teacherA, 100, 32);
		UUID greetings = createLesson(teacherA, course, "Greetings", 1);
		UUID greetingsPart = createPart(teacherA, greetings, "Hello", 1);
		imageItem(teacherA, greetingsPart, fileP.id(), 1);
		imageItem(teacherA, greetingsPart, fileX.id(), 2);
		// and a lesson "Quiz" whose item refers in the same way to an answer file R of a student of A
		UUID student = createUser("STUDENT", "Анна Иванова", "anna@example.com", STUDENT_PASSWORD, true);
		assignStudent(teacherA, student);
		com.teachdash.media.support.AnswerFiles.Row fileR = answerFiles().createImage(student, teacherA, bytes(80, 33),
				"image/png");
		UUID quiz = createLesson(teacherA, course, "Quiz", 2);
		imageItem(teacherA, createPart(teacherA, quiz, "Questions", 1), fileR.id(), 1);
		// and a lesson "Payload" whose item has X only in its payload (its item_media row is P)
		UUID payloadLesson = createLesson(teacherA, course, "Payload", 3);
		UUID payloadItem = createItem(teacherA, createPart(teacherA, payloadLesson, "Only payload", 1), "image",
				"{\"mediaId\":\"" + fileX.id() + "\"}", 1);
		link(payloadItem, fileP.id());
		// and a lesson "Rows" whose item has X only in an item_media row (its payload refers to P)
		UUID rowsLesson = createLesson(teacherA, course, "Rows", 4);
		UUID rowsItem = createItem(teacherA, createPart(teacherA, rowsLesson, "Only rows", 1), "image",
				"{\"mediaId\":\"" + fileP.id() + "\"}", 1);
		link(rowsItem, fileX.id());
		String token = insertCourseLink(teacherA, course);
		// and a logged-in teacher B with a course of the same language pair
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "My English", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		Written before = written();
		long usedBefore = usedBytes(teacherB);

		// when teacher B copies "Greetings", "Quiz", "Payload" and "Rows" with the link
		List<Response> responses = List.of(
				copyShared(clientB, token, greetings, target),
				copyShared(clientB, token, quiz, target),
				copyShared(clientB, token, payloadLesson, target),
				copyShared(clientB, token, rowsLesson, target));

		// then all four responses are 404 with code NOT_FOUND and no errors property, bodies equal apart from instance
		assertUniformNotFound(responses, "Greetings", "Quiz", "Payload", "Rows", "English B1", "Ольга", "Вера",
				"\"en\"", "\"ru\"");
		// and nothing is written (no lesson, part, item, item_media or media_files row, no stored file, usedBytes unchanged)
		assertEquals(before, written());
		assertEquals(0, countLessons(target));
		assertEquals(usedBefore, usedBytes(teacherB));
	}

	@Test
	@DisplayName("[content-sharing/R8-S5] Input errors")
	void inputErrors() {
		// given a valid link of teacher A with a lesson
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		String token = insertLessonLink(teacherA, greetings);
		// and a logged-in teacher B with the course "My English"
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "My English", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		Written before = written();

		// when teacher B posts with an empty, blank, missing and 65-character token, with no lessonId, with lessonId "not-a-uuid", with no targetCourseId, with targetCourseId "not-a-uuid" and with no body
		Response empty = clientB.post(COPY, copyRequest("", greetings, target));
		Response blank = clientB.post(COPY, copyRequest("   ", greetings, target));
		Response missing = clientB.post(COPY, copyRequest(null, greetings, target));
		Response tooLong = clientB.post(COPY, copyRequest("a".repeat(65), greetings, target));
		Response noLessonId = clientB.post(COPY, copyRequest(token, null, target));
		Map<String, Object> badLesson = new HashMap<>(copyRequest(token, greetings, target));
		badLesson.put("lessonId", "not-a-uuid");
		Response malformedLesson = clientB.post(COPY, badLesson);
		Response noTarget = clientB.post(COPY, copyRequest(token, greetings, null));
		Map<String, Object> badTarget = new HashMap<>(copyRequest(token, greetings, target));
		badTarget.put("targetCourseId", "not-a-uuid");
		Response malformedTarget = clientB.post(COPY, badTarget);
		Response noBody = clientB.post(COPY);

		// then the first eight responses are 400 with code VALIDATION_FAILED and an errors property naming the field
		assertValidationFailed(empty, "token");
		assertValidationFailed(blank, "token");
		assertValidationFailed(missing, "token");
		assertValidationFailed(tooLong, "token");
		assertValidationFailed(noLessonId, "lessonId");
		assertValidationFailed(malformedLesson, "lessonId");
		assertValidationFailed(noTarget, "targetCourseId");
		assertValidationFailed(malformedTarget, "targetCourseId");
		// and the last is 400 MALFORMED_REQUEST with no errors
		noBody.then().statusCode(400)
				.body("code", org.hamcrest.Matchers.equalTo("MALFORMED_REQUEST"))
				.body("$", not(hasKey("errors")));
		// and none contains content of the link, and "My English" gains nothing
		List<Response> all = new ArrayList<>(List.of(empty, blank, missing, tooLong, noLessonId, malformedLesson,
				noTarget, malformedTarget, noBody));
		for (Response response : all) {
			assertNoText(response, "English B1", "Greetings", "Ольга Петрова");
		}
		assertEquals(before, written());
		assertEquals(0, countLessons(target));
	}

	@Test
	@DisplayName("[content-sharing/R8-S6] A language pair mismatch and a full course are refused")
	void aLanguagePairMismatchAndAFullCourseAreRefused() {
		// given teacher A with the lesson "Greetings" (instruction "en", target "en") with a link and the lesson "Басни Крылова" (instruction "ru", no target) with a link
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English A", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		String greetingsLink = insertLessonLink(teacherA, greetings);
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		String fablesLink = insertLessonLink(teacherA, fables);
		// and teacher B with the courses "English B1" (en, en), "Английский B1" (ru, en), "Reading" (en, no target), "Литература" (ru, no target) and "Full" (en, en) holding 100 lessons
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID englishB1 = createCourse(teacherB, "English B1", "en", "en");
		UUID russianEnglish = createCourse(teacherB, "Английский B1", "ru", "en");
		UUID reading = createCourse(teacherB, "Reading", "en", null);
		UUID literatureB = createCourse(teacherB, "Литература", "ru", null);
		UUID full = fullCourse(teacherB, "Full", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		Written before = written();

		// when teacher B copies "Greetings" into "Английский B1", "Reading" and "Литература", "Басни Крылова" into "English B1", and "Greetings" into "Full"
		List<Response> mismatches = List.of(
				copyShared(clientB, greetingsLink, greetings, russianEnglish),
				copyShared(clientB, greetingsLink, greetings, reading),
				copyShared(clientB, greetingsLink, greetings, literatureB),
				copyShared(clientB, fablesLink, fables, englishB1));
		Response limit = copyShared(clientB, greetingsLink, greetings, full);
		Written after = written();
		Response english201 = copyShared(clientB, greetingsLink, greetings, englishB1);
		Response literature201 = copyShared(clientB, fablesLink, fables, literatureB);

		// then the first four responses are 409 with code LANGUAGE_PAIR_MISMATCH, the fifth is 409 with code LESSON_LIMIT_REACHED, none has an errors property
		for (Response response : mismatches) {
			assertConflict(response, "LANGUAGE_PAIR_MISMATCH");
		}
		assertConflict(limit, "LESSON_LIMIT_REACHED");
		// and nothing is written
		assertEquals(before, after);
		// and the copy of "Greetings" into "English B1" and of "Басни Крылова" into "Литература" is 201
		english201.then().statusCode(201);
		literature201.then().statusCode(201);
	}

	@Test
	@DisplayName("[content-sharing/R8-S13] The checks run in the documented order")
	void theChecksRunInTheDocumentedOrder() {
		// given teacher A with a lesson link L to the lesson "Greetings" (en, en) with the image file P of 300 bytes
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		ImageLesson greetings = imageLesson(teacherA, english, "Greetings", 1, 300, java.time.Duration.ZERO);
		String linkL = insertLessonLink(teacherA, greetings.lesson());
		// and a lesson link L2 to the lesson "Broken" (en, en) with the image file M of 300 bytes whose stored bytes are missing
		ImageLesson broken = imageLesson(teacherA, english, "Broken", 2, 300, java.time.Duration.ZERO);
		removeBytes(broken.file().storageKey());
		String linkL2 = insertLessonLink(teacherA, broken.lesson());
		// and teacher B with the course "Литература" (ru, no target), the full courses "Full" (en, en) and "Полный" (ru, no target), the course "Free" (en, en) and a library of 4900 bytes
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID literature = createCourse(teacherB, "Литература", "ru", null);
		UUID full = fullCourse(teacherB, "Full", "en", "en");
		UUID fullRu = fullCourse(teacherB, "Полный", "ru", null);
		UUID free = createCourse(teacherB, "Free", "en", "en");
		image(teacherB, 4900, 41);
		// and teacher C's course "Course of C"
		UUID teacherC = namedTeacher("Вера Кузнецова", "c@example.com");
		UUID courseOfC = createCourse(teacherC, "Course of C", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		Written before = written();

		// when teacher B copies with L an unknown lesson id into "Free"; "Greetings" into "Course of C"; "Greetings" into "Литература"; into "Полный"; into "Full"; into "Free"; and with L2 "Broken" into "Free"
		List<Response> responses = List.of(
				copyShared(clientB, linkL, UUID.randomUUID(), free),
				copyShared(clientB, linkL, greetings.lesson(), courseOfC),
				copyShared(clientB, linkL, greetings.lesson(), literature),
				copyShared(clientB, linkL, greetings.lesson(), fullRu),
				copyShared(clientB, linkL, greetings.lesson(), full),
				copyShared(clientB, linkL, greetings.lesson(), free),
				copyShared(clientB, linkL2, broken.lesson(), free));

		// then the responses are in order 404 (the lesson), 404 (the target)
		assertUniformNotFound(responses.subList(0, 2));
		// and 409 LANGUAGE_PAIR_MISMATCH, 409 LANGUAGE_PAIR_MISMATCH (the pair comes before the lesson limit)
		assertConflict(responses.get(2), "LANGUAGE_PAIR_MISMATCH");
		assertConflict(responses.get(3), "LANGUAGE_PAIR_MISMATCH");
		// and 409 LESSON_LIMIT_REACHED (before the quota)
		assertConflict(responses.get(4), "LESSON_LIMIT_REACHED");
		// and 409 MEDIA_QUOTA_EXCEEDED twice (the quota before the 404 for the missing bytes of M)
		responses.get(5).then().statusCode(409).body("code", org.hamcrest.Matchers.equalTo("MEDIA_QUOTA_EXCEEDED"));
		responses.get(6).then().statusCode(409).body("code", org.hamcrest.Matchers.equalTo("MEDIA_QUOTA_EXCEEDED"));
		// and nothing is written
		assertEquals(before, written());
	}

	@Test
	@DisplayName("[content-sharing/R8-S17] An item with a corrupt payload or an unknown type refuses the copy with the uniform 404")
	void anItemWithACorruptPayloadOrAnUnknownTypeRefusesTheCopyWithTheUniform404() {
		// given teacher A with lessons whose item payload has a mediaId that is not a UUID, a null mediaId, and an unknown item type
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID notUuid = createLesson(teacherA, course, "Not a UUID", 1);
		createItem(teacherA, createPart(teacherA, notUuid, "Part", 1), "image", "{\"mediaId\":\"not-a-uuid\"}", 1);
		UUID nullId = createLesson(teacherA, course, "Null id", 2);
		createItem(teacherA, createPart(teacherA, nullId, "Part", 1), "image", "{\"mediaId\":null}", 1);
		UUID unknown = createLesson(teacherA, course, "Unknown type", 3);
		UUID unknownItem = createItem(teacherA, createPart(teacherA, unknown, "Part", 1), "image", "{}", 1);
		jdbc.sql("update items set type = 'no-such-type' where id = :id").param("id", unknownItem).update();
		UUID nullPictures = createLesson(teacherA, course, "Null pictures", 4);
		createItem(teacherA, createPart(teacherA, nullPictures, "Part", 1), "label-pictures",
				"{\"mode\":\"pick\",\"pictures\":null}", 1);
		UUID nullPicture = createLesson(teacherA, course, "Null picture", 5);
		createItem(teacherA, createPart(teacherA, nullPicture, "Part", 1), "label-pictures",
				"{\"mode\":\"pick\",\"pictures\":[null]}", 1);
		String token = insertCourseLink(teacherA, course);
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "My English", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		Written before = written();

		// when teacher B copies each lesson
		List<Response> responses = List.of(
				copyShared(clientB, token, notUuid, target),
				copyShared(clientB, token, nullId, target),
				copyShared(clientB, token, unknown, target),
				copyShared(clientB, token, nullPictures, target),
				copyShared(clientB, token, nullPicture, target));

		// then each response is the uniform 404 and nothing is written
		assertUniformNotFound(responses);
		assertEquals(before, written());
	}

	@Test
	@DisplayName("[content-sharing/R8-S15] A reference to a file that is not the owner's library file is refused before the quota")
	void aReferenceToAFileThatIsNotTheOwnersLibraryFileIsRefusedBeforeTheQuota() {
		// given teacher A with a lesson link to "Greetings" with an image item (file P, 300 bytes) and a second image item whose payload and item_media row refer to teacher C's file X
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID teacherC = namedTeacher("Вера Кузнецова", "c@example.com");
		MediaRow fileX = image(teacherC, 90, 31);
		MediaRow fileP = image(teacherA, 300, 32);
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID part = createPart(teacherA, greetings, "Hello", 1);
		imageItem(teacherA, part, fileP.id(), 1);
		imageItem(teacherA, part, fileX.id(), 2);
		String token = insertLessonLink(teacherA, greetings);
		// and a logged-in teacher B with the course "Free" (en, en) and a library of 4900 bytes
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID free = createCourse(teacherB, "Free", "en", "en");
		image(teacherB, 4900, 41);
		TestClient clientB = loggedInAs("b@example.com");
		Written before = written();
		long usedBefore = usedBytes(teacherB);

		// when teacher B copies "Greetings" with the link into "Free"
		Response response = copyShared(clientB, token, greetings, free);

		// then the response is 404 NOT_FOUND with no errors property, not 409 MEDIA_QUOTA_EXCEEDED
		assertUniformNotFound(List.of(response), "Greetings", "English B1", "Ольга", "Вера");
		// and nothing is written (no lesson, part, item, item_media or media_files row, no stored file) and usedBytes is still 4900
		assertEquals(before, written());
		assertEquals(0, countLessons(free));
		assertEquals(4900, usedBytes(teacherB));
		assertEquals(usedBefore, usedBytes(teacherB));
	}

	@Test
	@DisplayName("[content-sharing/R8-S18] A lesson link regenerated or disabled while a copy waits for the course lock is refused")
	void aLessonLinkRegeneratedOrDisabledWhileACopyWaitsForTheCourseLockIsRefused() throws Exception {
		// given teacher A with a course with the lesson "Greetings" holding one image file P and a lesson link L1
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		ImageLesson greetings = imageLesson(teacherA, course, "Greetings", 1, 300, Duration.ZERO);
		String link1 = insertLessonLink(teacherA, greetings.lesson());
		// and a logged-in teacher B with a course of the same language pair
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "Мой английский", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		String link2 = TokenGenerator.generate();
		Written before = written();
		long usedBefore = usedBytes(teacherB);

		// when teacher B copies "Greetings" with L1 and, while that request waits for the course lock, the link is regenerated to L2
		Response regenerated = requestWhileOwnerHoldsCourseLock(course,
				() -> copyShared(clientB, link1, greetings.lesson(), target),
				"update share_links set token_hash = ? where lesson_id = ?", TokenHash.sha256Hex(link2),
				greetings.lesson());

		// then the response is the uniform 404, nothing is written, no new stored file remains and usedBytes is unchanged
		assertUniformNotFound(List.of(regenerated));
		assertEquals(before, written());
		assertEquals(usedBefore, usedBytes(teacherB));
		// and copying "Greetings" with L2 is 201
		Response withNewLink = copyShared(clientB, link2, greetings.lesson(), target);
		withNewLink.then().statusCode(201);

		// when the link L2 is disabled while a copy with L2 waits for the course lock
		Written beforeDisable = written();
		long usedBeforeDisable = usedBytes(teacherB);
		Response disabled = requestWhileOwnerHoldsCourseLock(course,
				() -> copyShared(clientB, link2, greetings.lesson(), target),
				"delete from share_links where lesson_id = ?", greetings.lesson());

		// then the response is the uniform 404, nothing is written, no new stored file remains and usedBytes is unchanged
		assertUniformNotFound(List.of(disabled));
		assertEquals(beforeDisable, written());
		assertEquals(usedBeforeDisable, usedBytes(teacherB));
	}

	@Test
	@DisplayName("[content-sharing/R8-S21] A bad file reference fixed by the owner while the copy waits for the lock does not fail the copy")
	void aBadFileReferenceFixedByTheOwnerWhileTheCopyWaitsForTheLockDoesNotFailTheCopy() throws Exception {
		// given teacher A with the lesson "Greetings" holding an image item with file P and a second image item that refers to teacher C's file X
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID teacherC = namedTeacher("Вера Кузнецова", "c@example.com");
		MediaRow fileX = image(teacherC, 90, 31);
		ImageLesson greetings = imageLesson(teacherA, course, "Greetings", 1, 100, Duration.ZERO);
		UUID badItem = imageItem(teacherA, greetings.part(), fileX.id(), 2);
		MediaRow fileQ = image(teacherA, 70, 32);
		String token = insertLessonLink(teacherA, greetings.lesson());
		// and a logged-in teacher B with a course of the same language pair
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "Мой английский", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");

		// when teacher B copies "Greetings" with L1 and, while that request waits for the course lock, teacher A fixes the second item inside the transaction that holds the lock and commits
		Response response = requestWhileOwnerHoldsCourseLock(course,
				() -> copyShared(clientB, token, greetings.lesson(), target),
				owner -> {
					owner.update("update items set payload = cast(? as jsonb) where id = ?",
							"{\"mediaId\":\"" + fileQ.id() + "\"}", badItem);
					owner.update("update item_media set media_id = ? where item_id = ?", fileQ.id(), badItem);
				});

		// then the response is 201 with a lesson that holds both image items with their own new files
		assertLessonCreated(response);
		List<MediaRow> copies = rowsOf(teacherB);
		assertEquals(2, copies.size());
		assertEquals(Set.of(greetings.file().sha256(), fileQ.sha256()),
				Set.of(copies.get(0).sha256(), copies.get(1).sha256()));
		// and no row or key of teacher B refers to X
		assertTrue(copies.stream().noneMatch(copy -> copy.sha256().equals(fileX.sha256())));
		// and usedBytes of teacher B is the size of P plus the size of Q
		assertEquals(170, usedBytes(teacherB));
	}

	@Test
	@DisplayName("[content-sharing/R8-S22] A copy refused by the lesson limit or the language pair writes no stored bytes at any time")
	void aCopyRefusedByTheLessonLimitOrTheLanguagePairWritesNoStoredBytesAtAnyTime() {
		// given teacher A with the lesson "Greetings" holding one image file P and a lesson link L1
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		ImageLesson greetings = imageLesson(teacherA, course, "Greetings", 1, 300, Duration.ZERO);
		String token = insertLessonLink(teacherA, greetings.lesson());
		// and a logged-in teacher B with a course that holds the maximum number of lessons and a course of another language pair
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID full = fullCourse(teacherB, "Full", "en", "en");
		UUID russian = createCourse(teacherB, "Литература", "ru", null);
		TestClient clientB = loggedInAs("b@example.com");
		// and a storage that records every put
		RecordingFailingStorage recording = RecordingFailingStorage.recording(storage.disk());
		storage.use(recording);
		Written before = written();

		// when teacher B copies "Greetings" into the full course and into the course of the other pair
		Response limit = copyShared(clientB, token, greetings.lesson(), full);
		Response mismatch = copyShared(clientB, token, greetings.lesson(), russian);

		// then the responses are 409 LESSON_LIMIT_REACHED and 409 LANGUAGE_PAIR_MISMATCH
		assertConflict(limit, "LESSON_LIMIT_REACHED");
		assertConflict(mismatch, "LANGUAGE_PAIR_MISMATCH");
		// and the storage received no put at any time, nothing is written and usedBytes is unchanged
		assertEquals(List.of(), recording.puts());
		assertEquals(before, written());
		assertEquals(0, usedBytes(teacherB));
	}
}
