package com.teachdash.lessons.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.lessons.support.LessonCopyApiTest;

/** content-copy R1: what the copy of an own lesson contains (R1-S1 to R1-S3). */
class CopyLessonTest extends LessonCopyApiTest {

	@Test
	@DisplayName("[content-copy/R1-S1] Copy an English lesson into another course")
	void copyAnEnglishLessonIntoAnotherCourse() {
		// given teacher A with the courses "English B1" and "English B2", the lesson "Intro" in the second and the lesson "Present Simple" in the first
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID b1 = createCourse(teacherA, "English B1", "en", "en");
		UUID b2 = createCourse(teacherA, "English B2", "en", "en");
		UUID intro = createLesson(teacherA, b2, "Intro", 1);
		UUID original = createPresentSimple(teacherA, b1, 1);
		var originalBefore = readLesson(original);
		var introBefore = readLesson(intro);
		var teacher = loggedInAs("a@example.com");

		// when teacher A copies "Present Simple" into "English B2"
		var response = copy(teacher, b2, original);

		// then the response is 201 with a new id, the title, position 2 and equal createdAt and updatedAt
		response.then().statusCode(201)
				.body("id", notNullValue())
				.body("title", equalTo("Present Simple"))
				.body("position", equalTo(2));
		assertEquals(response.<String>path("createdAt"), response.<String>path("updatedAt"));
		// and exactly the lesson-create properties are returned
		assertEquals(LESSON_PROPERTIES, response.<java.util.Map<String, Object>>path("$").keySet());
		// and the copy has the parts and items in the same order with the same type, title and payload
		var copy = readLesson(UUID.fromString(response.path("id")));
		assertEquals(originalBefore.shape(), copy.shape());
		// and the item without a title has none (not an empty string), and the title is kept
		assertEquals("Is it true?", copy.items().get(0).title());
		assertNull(copy.items().get(1).title());
		// and every item of the copy has version 1 although the original item has version 3
		assertEquals(3, originalBefore.items().get(0).version());
		assertTrue(copy.items().stream().allMatch(item -> item.version() == 1));
		// and all ids differ from the original ones
		Set<UUID> shared = new HashSet<>(copy.ids());
		shared.retainAll(originalBefore.ids());
		assertTrue(shared.isEmpty(), shared.toString());
		// and the original and "Intro" are unchanged
		assertEquals(originalBefore, readLesson(original));
		assertEquals(introBefore, readLesson(intro));
		assertEquals(List.of(1, 2), lessonPositions(b2));
	}

	@Test
	@DisplayName("[content-copy/R1-S2] Copy a Russian lesson into the same course")
	void copyARussianLessonIntoTheSameCourse() {
		// given teacher A with the course "Литература 9 класс" (instruction "ru", no target) holding two lessons, the first with a part and a free-text item with Russian text
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "Литература 9 класс", "ru", null);
		String title = "Падежи: именительный, родительный?";
		UUID original = createLesson(teacherA, course, title, 1);
		createLesson(teacherA, course, "Сказуемое", 2);
		UUID part = createPart(teacherA, original, "Разминка", 1);
		createItem(teacherA, part, "free-text", null,
				"{\"prompt\": \"Просклоняйте слово «стол» в родительном падеже — ё, й, ъ\"}", 1, 1);
		var originalBefore = readLesson(original);
		var teacher = loggedInAs("a@example.com");

		// when teacher A copies the first lesson into the same course
		var response = copy(teacher, course, original);

		// then the response is 201 with exactly that title and position 3
		response.then().statusCode(201)
				.body("title", equalTo(title))
				.body("position", equalTo(3));
		// and the course has the lessons at positions 1, 2, 3 without gaps
		assertEquals(List.of(1, 2, 3), lessonPositions(course));
		// and the copy has the part "Разминка" and the item with the same Russian payload, with new ids
		var copy = readLesson(UUID.fromString(response.path("id")));
		assertEquals(title, copy.title());
		assertEquals("Разминка", copy.parts().get(0).title());
		assertEquals(originalBefore.items().get(0).payload(), copy.items().get(0).payload());
		assertEquals(originalBefore.shape(), copy.shape());
		Set<UUID> shared = new HashSet<>(copy.ids());
		shared.retainAll(originalBefore.ids());
		assertTrue(shared.isEmpty(), shared.toString());
	}

	@Test
	@DisplayName("[content-copy/R1-S3] An empty lesson and a lesson with an empty part are copied")
	void anEmptyLessonAndALessonWithAnEmptyPartAreCopied() {
		// given teacher A with a course holding the lesson "Empty" with no parts and the lesson "Parts only" with one part "Notes" and no items
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID empty = createLesson(teacherA, course, "Empty", 1);
		UUID partsOnly = createLesson(teacherA, course, "Parts only", 2);
		createPart(teacherA, partsOnly, "Notes", 1);
		var teacher = loggedInAs("a@example.com");

		// when teacher A copies "Empty" and then "Parts only" into the same course
		var first = copy(teacher, course, empty);
		var second = copy(teacher, course, partsOnly);

		// then both responses are 201 with the same titles and the positions 3 and 4
		first.then().statusCode(201)
				.body("title", equalTo("Empty"))
				.body("position", equalTo(3));
		second.then().statusCode(201)
				.body("title", equalTo("Parts only"))
				.body("position", equalTo(4));
		// and the first copy has no parts
		assertTrue(readLesson(UUID.fromString(first.path("id"))).parts().isEmpty());
		// and the second has the part "Notes" with no items
		var copy = readLesson(UUID.fromString(second.path("id")));
		assertEquals(1, copy.parts().size());
		assertEquals("Notes", copy.parts().get(0).title());
		assertTrue(copy.parts().get(0).items().isEmpty());
	}
}
