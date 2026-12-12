package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.common.TokenGenerator;
import com.teachdash.common.TokenHash;
import com.teachdash.sharelinks.support.RecordingFailingStorage;
import com.teachdash.sharelinks.support.ShareCopyCourseApiTest;
import com.teachdash.support.TestClient;

/** content-sharing R10: a course copy is refused as a whole (link, input, course limit, title, not a library file). */
class ShareCopyCourseRefusalTest extends ShareCopyCourseApiTest {

	/** A course of the teacher with a lesson holding an image item of the file. */
	private UUID courseWithImage(UUID teacherId, String title, MediaRow file) {
		UUID course = createCourse(teacherId, title, "en", "en");
		UUID lesson = createLesson(teacherId, course, "Greetings", 1);
		imageItem(teacherId, createPart(teacherId, lesson, "Look", 1), file.id(), 1);
		return course;
	}

	@Test
	@DisplayName("[content-sharing/R10-S1] Every invalid link gives the identical 404 and writes nothing")
	void everyInvalidLinkGivesTheIdentical404AndWritesNothing() {
		// given teacher A with the course "English B1" with the lesson "Greetings", a course link C0 (then regenerated to C1, so C0 is old)
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		createLesson(teacherA, english, "Greetings", 1);
		String c0 = insertCourseLink(teacherA, english);
		jdbc.sql("delete from share_links where course_id = :course").param("course", english).update();
		String c1 = insertCourseLink(teacherA, english);
		// and a second course "Food course" with a course link F1 (then disabled)
		UUID food = createCourse(teacherA, "Food course", "en", "en");
		String f1 = insertCourseLink(teacherA, food);
		jdbc.sql("delete from share_links where course_id = :course").param("course", food).update();
		// and teacher D with the course "Курс D" with a course link C2 (D is then deactivated)
		UUID teacherD = namedTeacher("Игорь Сидоров", "d@example.com");
		UUID dCourse = createCourse(teacherD, "Курс D", "en", "en");
		String c2 = insertCourseLink(teacherD, dCourse);
		jdbc.sql("update users set active = false where id = :id").param("id", teacherD).update();
		// and a logged-in teacher B with two courses
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		createCourse(teacherB, "My Russian", "ru", null);
		TestClient clientB = loggedInAs("b@example.com");
		String random43 = TokenGenerator.generate();
		String random64 = (TokenGenerator.generate() + TokenGenerator.generate()).substring(0, 64);
		CourseWritten before = courseWritten();

		// when teacher B copies with the token C0, F1, C2, a random 43-character token and a 64-character token not stored, each with the title "Copy"
		List<Response> responses = List.of(
				copyCourse(clientB, c0, "Copy"),
				copyCourse(clientB, f1, "Copy"),
				copyCourse(clientB, c2, "Copy"),
				copyCourse(clientB, random43, "Copy"),
				copyCourse(clientB, random64, "Copy"));
		CourseWritten after = courseWritten();

		// then all five responses are 404 with code NOT_FOUND, no errors property, bodies equal apart from instance, none naming a title, a teacher or a language
		assertEquals(5, responses.size());
		assertUniformNotFound(responses, "English B1", "Greetings", "Food course", "Курс D", "Ольга", "Игорь",
				"\"en\"", "\"ru\"");
		// and teacher B still has exactly two courses and no new lesson, part, item or file
		assertEquals(2, countCourses(teacherB));
		assertEquals(before, after);
		// and copying with C1 and the title "Copy" is 201
		Response valid = copyCourse(clientB, c1, "Copy");
		valid.then().statusCode(201);
	}

	@Test
	@DisplayName("[content-sharing/R10-S2] A lesson link is not accepted")
	void aLessonLinkIsNotAccepted() {
		// given teacher A with the course "English B1" with the lesson "Greetings" and a lesson link G on it
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		String g = insertLessonLink(teacherA, greetings);
		// and a logged-in teacher B with two courses
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		createCourse(teacherB, "My Russian", "ru", null);
		TestClient clientB = loggedInAs("b@example.com");
		CourseWritten before = courseWritten();

		// when teacher B copies with the token G and the title "Greetings copy", and with a random unknown token and the same title
		List<Response> responses = List.of(
				copyCourse(clientB, g, "Greetings copy"),
				copyCourse(clientB, TokenGenerator.generate(), "Greetings copy"));
		CourseWritten after = courseWritten();

		// then both responses are 404 with code NOT_FOUND, no errors property, bodies equal apart from instance
		// and none contains "Greetings" or "English B1"
		assertUniformNotFound(responses, "Greetings", "English B1");
		// and teacher B still has exactly two courses and no new lesson, part, item or file
		assertEquals(2, countCourses(teacherB));
		assertEquals(before, after);
	}

	@Test
	@DisplayName("[content-sharing/R10-S4] Input errors")
	void inputErrors() {
		// given a valid course link of teacher A
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		createLesson(teacherA, english, "Greetings", 1);
		String token = insertCourseLink(teacherA, english);
		// and a logged-in teacher B with one course
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		String title = "Новый курс";

		// when teacher B posts with an empty, blank, missing and 65-character token (each with a valid title)
		Response emptyToken = clientB.post(COPY_COURSE, courseCopyRequest("", title));
		Response blankToken = clientB.post(COPY_COURSE, courseCopyRequest("   ", title));
		Response missingToken = clientB.post(COPY_COURSE, courseCopyRequest(null, title));
		Response longToken = clientB.post(COPY_COURSE, courseCopyRequest("a".repeat(65), title));
		// and with a missing title, a blank title, a title of 201 Cyrillic letters and a title "!!!" (each with the valid token)
		Response missingTitle = clientB.post(COPY_COURSE, courseCopyRequest(token, null));
		Response blankTitle = clientB.post(COPY_COURSE, courseCopyRequest(token, "   "));
		Response longTitle = clientB.post(COPY_COURSE, courseCopyRequest(token, "Я".repeat(201)));
		Response noLetters = clientB.post(COPY_COURSE, courseCopyRequest(token, "!!!"));
		// and with no body
		Response noBody = clientB.post(COPY_COURSE);
		long coursesBefore = countCourses(teacherB);
		// and then posts the valid token with the title "  Грамматика​  " (ending in a zero-width space)
		Response valid = clientB.post(COPY_COURSE, courseCopyRequest(token, "  Грамматика​  "));

		// then the first eight responses are 400 with code VALIDATION_FAILED and an errors property naming the field
		assertValidationFailed(emptyToken, "token");
		assertValidationFailed(blankToken, "token");
		assertValidationFailed(missingToken, "token");
		assertValidationFailed(longToken, "token");
		assertValidationFailed(missingTitle, "title");
		blankTitle.then().statusCode(400).body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(error("title", "REQUIRED"))));
		longTitle.then().statusCode(400).body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(error("title", "TOO_LONG"))));
		noLetters.then().statusCode(400).body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(error("title", "INVALID_FORMAT"))));
		// and the ninth is 400 MALFORMED_REQUEST with no errors
		noBody.then().statusCode(400)
				.body("code", equalTo("MALFORMED_REQUEST"))
				.body("$", not(hasKey("errors")));
		// and none contains content of the link
		List<Response> all = new ArrayList<>(List.of(emptyToken, blankToken, missingToken, longToken, missingTitle,
				blankTitle, longTitle, noLetters, noBody));
		for (Response response : all) {
			assertNoText(response, "English B1", "Greetings", "Ольга Петрова");
		}
		// and teacher B still had exactly one course before the last request
		assertEquals(1, coursesBefore);
		// and the last response is 201 with the title "Грамматика"
		valid.then().statusCode(201).body("title", equalTo("Грамматика"));
	}

	@Test
	@DisplayName("[content-sharing/R10-S5] A teacher with 20 courses cannot copy")
	void aTeacherWith20CoursesCannotCopy() {
		// given a valid course link to a course with an image (file P)
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = courseWithImage(teacherA, "English B1", image(teacherA, 100, 1));
		String token = insertCourseLink(teacherA, english);
		// and teacher B with 20 courses including one titled "Course 1" and a library of 100 bytes
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		for (int i = 1; i <= 20; i++) {
			createCourse(teacherB, "Course " + i, "en", "en");
		}
		image(teacherB, 100, 2);
		TestClient clientB = loggedInAs("b@example.com");
		// and teacher E with 19 courses
		UUID teacherE = namedTeacher("Елена Белова", "e@example.com");
		for (int i = 1; i <= 19; i++) {
			createCourse(teacherE, "Курс " + i, "en", "en");
		}
		TestClient clientE = loggedInAs("e@example.com");
		CourseWritten before = courseWritten();

		// when teacher B copies with the title "Course 21" and with the title "Course 1"
		Response over = copyCourse(clientB, token, "Course 21");
		Response taken = copyCourse(clientB, token, "Course 1");
		CourseWritten after = courseWritten();
		long usedAfter = usedBytes(teacherB);
		// and teacher E copies with the title "Course 20"
		Response fromE = copyCourse(clientE, token, "Course 20");

		// then teacher B's two responses are 409 with code COURSE_LIMIT_REACHED and no errors property
		assertConflict(over, "COURSE_LIMIT_REACHED");
		assertConflict(taken, "COURSE_LIMIT_REACHED");
		// and teacher B still has 20 courses and usedBytes 100 with no new file
		assertEquals(20, countCourses(teacherB));
		assertEquals(100, usedAfter);
		assertEquals(before, after);
		// and teacher E's response is 201 and teacher E has 20 courses
		fromE.then().statusCode(201);
		assertEquals(20, countCourses(teacherE));
	}

	@Test
	@DisplayName("[content-sharing/R10-S6] A title the teacher already uses is refused, ignoring case")
	void aTitleTheTeacherAlreadyUsesIsRefusedIgnoringCase() {
		// given a valid course link to a course with an image (file P)
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = courseWithImage(teacherA, "English B1", image(teacherA, 100, 1));
		String token = insertCourseLink(teacherA, english);
		// and a logged-in teacher B with the courses "Grammar" and "Грамматика" and a library of 100 bytes
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "Grammar", "en", "en");
		createCourse(teacherB, "Грамматика", "ru", null);
		image(teacherB, 100, 2);
		TestClient clientB = loggedInAs("b@example.com");
		// and teacher C with a course "Grammar"
		UUID teacherC = namedTeacher("Вера Кузнецова", "c@example.com");
		createCourse(teacherC, "Grammar", "en", "en");
		TestClient clientC = loggedInAs("c@example.com");
		CourseWritten before = courseWritten();

		// when teacher B copies with the titles "GRAMMAR", "  грамматика " and "Grammar"
		List<Response> refused = List.of(
				copyCourse(clientB, token, "GRAMMAR"),
				copyCourse(clientB, token, "  грамматика "),
				copyCourse(clientB, token, "Grammar"));
		CourseWritten after = courseWritten();
		long usedAfter = usedBytes(teacherB);
		// and teacher C copies with the title "Грамматика"
		Response fromC = copyCourse(clientC, token, "Грамматика");

		// then teacher B's three responses are 409 with code TITLE_TAKEN and errors exactly the title error
		for (Response response : refused) {
			response.then().statusCode(409)
					.body("code", equalTo("TITLE_TAKEN"))
					.body("errors", equalTo(List.of(error("title", "TITLE_TAKEN"))));
		}
		// and teacher B still has exactly two courses, no lesson or new file and usedBytes 100
		assertEquals(2, countCourses(teacherB));
		assertEquals(100, usedAfter);
		assertEquals(before, after);
		// and teacher C's response is 201
		fromC.then().statusCode(201);
	}

	@Test
	@DisplayName("[content-sharing/R10-S11] A reference to a file that is not the owner's library file refuses the copy")
	void aReferenceToAFileThatIsNotTheOwnersLibraryFileRefusesTheCopy() {
		// given teacher A with the files P (own) and X (teacher C's) and an answer file R of a student of A
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID teacherC = namedTeacher("Вера Кузнецова", "c@example.com");
		MediaRow fileX = image(teacherC, 90, 31);
		MediaRow fileP = image(teacherA, 100, 32);
		UUID student = createUser("STUDENT", "Анна Иванова", "anna@example.com", STUDENT_PASSWORD, true);
		assignStudent(teacherA, student);
		com.teachdash.media.support.AnswerFiles.Row fileR = answerFiles().createImage(student, teacherA, bytes(80, 33),
				"image/png");
		// and a course "Mixed" with a lesson "Good" with an image item (P) and a lesson "Bad" with an image item whose payload and item_media row refer to X
		UUID mixed = createCourse(teacherA, "Mixed", "en", "en");
		UUID good = createLesson(teacherA, mixed, "Good", 1);
		imageItem(teacherA, createPart(teacherA, good, "Hello", 1), fileP.id(), 1);
		UUID bad = createLesson(teacherA, mixed, "Bad", 2);
		imageItem(teacherA, createPart(teacherA, bad, "Oops", 1), fileX.id(), 1);
		// and a course "Quiz" whose item refers in the same way to the answer file R
		UUID quiz = createCourse(teacherA, "Quiz", "en", "en");
		UUID quizLesson = createLesson(teacherA, quiz, "Questions", 1);
		imageItem(teacherA, createPart(teacherA, quizLesson, "Q", 1), fileR.id(), 1);
		// and a course "Payload" whose item has X only in its payload (its item_media row is P)
		UUID payload = createCourse(teacherA, "Payload", "en", "en");
		UUID payloadLesson = createLesson(teacherA, payload, "Only payload", 1);
		UUID payloadItem = createItem(teacherA, createPart(teacherA, payloadLesson, "P", 1), "image",
				"{\"mediaId\":\"" + fileX.id() + "\"}", 1);
		link(payloadItem, fileP.id());
		// and a course "Rows" whose item has X only in an item_media row (its payload refers to P)
		UUID rows = createCourse(teacherA, "Rows", "en", "en");
		UUID rowsLesson = createLesson(teacherA, rows, "Only rows", 1);
		UUID rowsItem = createItem(teacherA, createPart(teacherA, rowsLesson, "R", 1), "image",
				"{\"mediaId\":\"" + fileP.id() + "\"}", 1);
		link(rowsItem, fileX.id());
		// and a course "Overflow" with an image item (file P2, 300 bytes) and a second item that refers to X
		UUID overflow = createCourse(teacherA, "Overflow", "en", "en");
		UUID overflowLesson = createLesson(teacherA, overflow, "Big", 1);
		UUID overflowPart = createPart(teacherA, overflowLesson, "B", 1);
		imageItem(teacherA, overflowPart, image(teacherA, 300, 34).id(), 1);
		imageItem(teacherA, overflowPart, fileX.id(), 2);
		// and a course link on each of the five courses
		List<String> tokens = List.of(insertCourseLink(teacherA, mixed), insertCourseLink(teacherA, quiz),
				insertCourseLink(teacherA, payload), insertCourseLink(teacherA, rows),
				insertCourseLink(teacherA, overflow));
		// and a logged-in teacher B with two courses and a library of 4900 bytes (the quota is 5000, so the copy would also exceed it)
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		createCourse(teacherB, "My Russian", "ru", null);
		image(teacherB, 4900, 35);
		TestClient clientB = loggedInAs("b@example.com");
		CourseWritten before = courseWritten();
		long usedBefore = usedBytes(teacherB);

		// when teacher B copies each of the five courses with a new title
		List<Response> responses = new ArrayList<>();
		for (int i = 0; i < tokens.size(); i++) {
			responses.add(copyCourse(clientB, tokens.get(i), "Copy " + (i + 1)));
		}
		CourseWritten after = courseWritten();

		// then all five responses are 404 with code NOT_FOUND and no errors property, bodies equal apart from instance, none naming a title, a name or a language
		assertEquals(5, responses.size());
		assertUniformNotFound(responses, "Mixed", "Quiz", "Payload", "Rows", "Overflow", "Good", "Bad", "Ольга",
				"Вера", "\"en\"", "\"ru\"");
		// and teacher B still has exactly two courses, nothing else is written and usedBytes is still 4900 (the "Overflow" course gives 404, not MEDIA_QUOTA_EXCEEDED)
		assertEquals(2, countCourses(teacherB));
		assertEquals(before, after);
		assertEquals(usedBefore, usedBytes(teacherB));
		assertEquals(4900, usedBytes(teacherB));
	}

	@Test
	@DisplayName("[content-sharing/R10-S14] A course link regenerated or disabled while a copy waits for the course lock is refused")
	void aCourseLinkRegeneratedOrDisabledWhileACopyWaitsForTheCourseLockIsRefused() throws Exception {
		// given teacher A with a course "English B1" with a lesson holding one image file P and a course link C1
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = courseWithImage(teacherA, "English B1", image(teacherA, 300, 1));
		String link1 = insertCourseLink(teacherA, english);
		// and a logged-in teacher B with two courses
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		createCourse(teacherB, "My Russian", "ru", null);
		TestClient clientB = loggedInAs("b@example.com");
		String link2 = TokenGenerator.generate();
		CourseWritten before = courseWritten();
		long usedBefore = usedBytes(teacherB);

		// when teacher B copies the course with C1 and, while that request waits for the course lock, the link is regenerated to C2
		Response regenerated = requestWhileOwnerHoldsCourseLock(english,
				() -> copyCourse(clientB, link1, "Copy"),
				"update share_links set token_hash = ? where course_id = ?", TokenHash.sha256Hex(link2), english);

		// then the response is the uniform 404, teacher B still has two courses, nothing is written and usedBytes is unchanged
		assertUniformNotFound(List.of(regenerated));
		assertEquals(2, countCourses(teacherB));
		assertEquals(before, courseWritten());
		assertEquals(usedBefore, usedBytes(teacherB));
		// and copying with C2 and the title "Copy" is 201
		copyCourse(clientB, link2, "Copy").then().statusCode(201);

		// when the course link C2 is disabled while a copy with C2 waits for the course lock
		CourseWritten beforeDisable = courseWritten();
		long usedBeforeDisable = usedBytes(teacherB);
		long coursesBeforeDisable = countCourses(teacherB);
		Response disabled = requestWhileOwnerHoldsCourseLock(english,
				() -> copyCourse(clientB, link2, "Second copy"),
				"delete from share_links where course_id = ?", english);

		// then the response is the uniform 404, nothing is written and usedBytes is unchanged
		assertUniformNotFound(List.of(disabled));
		assertEquals(coursesBeforeDisable, countCourses(teacherB));
		assertEquals(beforeDisable.content(), courseWritten().content());
		assertEquals(usedBeforeDisable, usedBytes(teacherB));
	}

	@Test
	@DisplayName("[content-sharing/R10-S17] A bad file reference fixed by the owner while the copy waits for the lock does not fail the copy")
	void aBadFileReferenceFixedByTheOwnerWhileTheCopyWaitsForTheLockDoesNotFailTheCopy() throws Exception {
		// given teacher A with a course with a lesson holding an image item with file P and a second image item that refers to teacher C's file X
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID teacherC = namedTeacher("Вера Кузнецова", "c@example.com");
		MediaRow fileX = image(teacherC, 90, 31);
		MediaRow fileP = image(teacherA, 100, 32);
		MediaRow fileQ = image(teacherA, 70, 33);
		UUID english = courseWithImage(teacherA, "English B1", fileP);
		UUID part = jdbc
				.sql("select p.id from parts p join lessons l on l.id = p.lesson_id where l.course_id = :course")
				.param("course", english).query(UUID.class).single();
		UUID badItem = imageItem(teacherA, part, fileX.id(), 2);
		String token = insertCourseLink(teacherA, english);
		// and a logged-in teacher B with two courses
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		createCourse(teacherB, "My Russian", "ru", null);
		TestClient clientB = loggedInAs("b@example.com");

		// when teacher B copies the course and, while that request waits for the course lock, teacher A fixes the second item inside the transaction that holds the lock and commits
		Response response = requestWhileOwnerHoldsCourseLock(english,
				() -> copyCourse(clientB, token, "Copy"),
				owner -> {
					owner.update("update items set payload = cast(? as jsonb) where id = ?",
							"{\"mediaId\":\"" + fileQ.id() + "\"}", badItem);
					owner.update("update item_media set media_id = ? where item_id = ?", fileQ.id(), badItem);
				});

		// then the response is 201 with a new course "Copy" whose lesson holds both image items with their own new files
		assertCourseCreated(response);
		List<MediaRow> copies = rowsOf(teacherB);
		assertEquals(2, copies.size());
		assertEquals(Set.of(fileP.sha256(), fileQ.sha256()), Set.of(copies.get(0).sha256(), copies.get(1).sha256()));
		// and no row or key of teacher B refers to X, and usedBytes of teacher B is the size of P plus the size of Q
		assertTrue(copies.stream().noneMatch(copy -> copy.sha256().equals(fileX.sha256())));
		assertEquals(170, usedBytes(teacherB));
	}

	@Test
	@DisplayName("[content-sharing/R10-S18] A copy refused by the course limit or a taken title writes no stored bytes at any time")
	void aCopyRefusedByTheCourseLimitOrATakenTitleWritesNoStoredBytesAtAnyTime() {
		// given a course link to a course with the image file P
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = courseWithImage(teacherA, "English B1", image(teacherA, 100, 1));
		String token = insertCourseLink(teacherA, english);
		// and a logged-in teacher B with 20 courses
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		for (int i = 1; i <= 20; i++) {
			createCourse(teacherB, "Course " + i, "en", "en");
		}
		TestClient clientB = loggedInAs("b@example.com");
		// and a teacher E with 2 courses including one titled "Taken"
		UUID teacherE = namedTeacher("Елена Белова", "e@example.com");
		createCourse(teacherE, "Taken", "en", "en");
		createCourse(teacherE, "Other", "en", "en");
		TestClient clientE = loggedInAs("e@example.com");
		// and a storage that records every put
		RecordingFailingStorage recording = RecordingFailingStorage.recording(storage.disk());
		storage.use(recording);
		CourseWritten before = courseWritten();

		// when teacher B copies the course with the title "Fresh" and teacher E copies it with the title "Taken"
		Response over = copyCourse(clientB, token, "Fresh");
		Response taken = copyCourse(clientE, token, "Taken");

		// then the responses are 409 COURSE_LIMIT_REACHED and 409 TITLE_TAKEN
		assertConflict(over, "COURSE_LIMIT_REACHED");
		taken.then().statusCode(409).body("code", equalTo("TITLE_TAKEN"));
		// and the storage received no put at any time, nothing is written and usedBytes is unchanged
		assertEquals(List.of(), recording.puts());
		assertEquals(before, courseWritten());
		assertEquals(0, usedBytes(teacherB));
		assertEquals(0, usedBytes(teacherE));
	}
}
