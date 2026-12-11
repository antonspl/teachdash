package com.teachdash.lessons.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.lessons.support.LessonCopyApiTest;

/** content-copy R2: language pairs and the lesson limit (R2-S3 to R2-S5). */
class CopyLessonLanguageAndLimitTest extends LessonCopyApiTest {

	@Test
	@DisplayName("[content-copy/R2-S3] A language pair mismatch is refused")
	void aLanguagePairMismatchIsRefused() {
		// given teacher A with "Mine" in "English B1" (en, en) and four other courses with one lesson each
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID mine = createLesson(teacherA, english, "Mine", 1);
		UUID russianForEnglish = createCourse(teacherA, "Russian for English speakers", "en", "ru");
		createLesson(teacherA, russianForEnglish, "Lesson", 1);
		UUID englishInRussian = createCourse(teacherA, "Английский B1", "ru", "en");
		createLesson(teacherA, englishInRussian, "Lesson", 1);
		UUID literature = createCourse(teacherA, "Литература", "ru", null);
		UUID literatureLesson = createLesson(teacherA, literature, "Lesson", 1);
		UUID reading = createCourse(teacherA, "Reading", "en", null);
		UUID readingLesson = createLesson(teacherA, reading, "Lesson", 1);
		var teacher = loggedInAs("a@example.com");

		// when teacher A copies "Mine" into the four courses, a lesson of "Литература" into "Reading" and a lesson of "Reading" into "English B1"
		List<Response> responses = List.of(
				copy(teacher, russianForEnglish, mine),
				copy(teacher, englishInRussian, mine),
				copy(teacher, literature, mine),
				copy(teacher, reading, mine),
				copy(teacher, reading, literatureLesson),
				copy(teacher, english, readingLesson));

		// then every response is 409 LANGUAGE_PAIR_MISMATCH with no errors property
		for (Response response : responses) {
			response.then().statusCode(409)
					.body("code", equalTo("LANGUAGE_PAIR_MISMATCH"))
					.body("$", not(hasKey("errors")));
		}
		// and none of the five courses gains a lesson
		for (UUID course : List.of(english, russianForEnglish, englishInRussian, literature, reading)) {
			assertEquals(1, countLessons(course));
		}
	}

	@Test
	@DisplayName("[content-copy/R2-S4] Courses with no target language and the same instruction language match")
	void coursesWithNoTargetLanguageAndTheSameInstructionLanguageMatch() {
		// given teacher A with two courses (ru, no target), the first holding "Сказуемое" with one part and one item
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID ninth = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID tenth = createCourse(teacherA, "Литература 10 класс", "ru", null);
		UUID original = createLesson(teacherA, ninth, "Сказуемое", 1);
		UUID part = createPart(teacherA, original, "Разминка", 1);
		createItem(teacherA, part, "free-text", null, "{\"prompt\": \"Найдите сказуемое.\"}", 1, 1);
		var originalBefore = readLesson(original);
		var teacher = loggedInAs("a@example.com");

		// when teacher A copies "Сказуемое" into "Литература 10 класс"
		var response = copy(teacher, tenth, original);

		// then the response is 201 with the title "Сказуемое" and position 1
		response.then().statusCode(201)
				.body("title", equalTo("Сказуемое"))
				.body("position", equalTo(1));
		// and the copy has its part and item
		assertEquals(originalBefore.shape(), readLesson(copiedId(response)).shape());
		assertEquals(1, readLesson(copiedId(response)).items().size());
	}

	@Test
	@DisplayName("[content-copy/R2-S5] A target course at the lesson limit is refused")
	void aTargetCourseAtTheLessonLimitIsRefused() {
		// given teacher A with the course "Full" with 100 lessons and "Mine" with a part and an item in "Other" of the same language pair
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID full = createCourse(teacherA, "Full", "en", "en");
		UUID other = createCourse(teacherA, "Other", "en", "en");
		for (int i = 1; i <= 100; i++) {
			createLesson(teacherA, full, "Lesson " + i, i);
		}
		UUID mine = createLesson(teacherA, other, "Mine", 1);
		UUID part = createPart(teacherA, mine, "Part", 1);
		createItem(teacherA, part, "free-text", null, "{\"prompt\": \"Write.\"}", 1, 1);
		var teacher = loggedInAs("a@example.com");

		// when teacher A copies "Mine" into "Full", and then a lesson of "Full" into "Full"
		var fromOther = copy(teacher, full, mine);
		var fromFull = copy(teacher, full, lessonAt(full, 1));

		// then both responses are 409 LESSON_LIMIT_REACHED
		for (Response response : List.of(fromOther, fromFull)) {
			response.then().statusCode(409).body("code", equalTo("LESSON_LIMIT_REACHED"));
		}
		// and "Full" still has 100 lessons
		assertEquals(100, countLessons(full));
		// and after teacher A deletes one lesson of "Full" a copy into "Full" is 201 with position 100
		teacher.delete(lessonPath(full, lessonAt(full, 50))).then().statusCode(204);
		var afterDelete = copy(teacher, full, mine);
		afterDelete.then().statusCode(201).body("position", equalTo(100));
		assertTrue(lessonExists(copiedId(afterDelete)));
	}
}
