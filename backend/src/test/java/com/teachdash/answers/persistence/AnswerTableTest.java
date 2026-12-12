package com.teachdash.answers.persistence;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.answers.support.AnswersApiTest;

/** answers R1: what the table refuses. */
class AnswerTableTest extends AnswersApiTest {

	/** Inserts a row with the given keys and result; returns the SQLState of the refusal, or null when accepted. */
	private String tryInsert(UUID student, UUID item, UUID course, String result) {
		try {
			jdbc.sql("""
					insert into answers (student_id, item_id, course_id, item_type, result, answer, item_version,
					                     item_snapshot, submitted_at)
					values (:student, :item, :course, 'gap-fill', :result, cast('["x"]' as jsonb), 1,
					        cast('{}' as jsonb), :now)
					""")
					.param("student", student)
					.param("item", item)
					.param("course", course)
					.param("result", result)
					.param("now", Timestamp.from(Instant.now(clock)))
					.update();
			return null;
		}
		catch (org.springframework.dao.DataAccessException e) {
			java.sql.SQLException sql = (java.sql.SQLException) org.springframework.core.NestedExceptionUtils
					.getMostSpecificCause(e);
			return sql.getSQLState();
		}
	}

	@Test
	@DisplayName("[answers/R1-S10] The table refuses a duplicate, an unassigned pair, an unknown item and an unknown result")
	void theTableRefusesADuplicateAnUnassignedPairAnUnknownItemAndAnUnknownResult() {
		// given the student "Anna" assigned to the course C1 only, a gap-fill item I1 of C1, an item I2 of the course C2, a second item I3 of C1 with no row, and a row (Anna, I1, C1) stored by the test directly with the result unchecked
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID c1 = createCourse(teacher, "English B1", "en", "en");
		UUID c2 = createCourse(teacher, "English B2", "en", "en");
		UUID anna = assignedStudent(teacher, c1, "Anna", "anna@example.com");
		UUID lesson1 = createLesson(teacher, c1, "Greetings", 1);
		UUID i1 = createGapFillItem(teacher, createPart(teacher, lesson1, "Hello", 1), "Cats", 1, 1, gap("cat"));
		UUID lesson2 = createLesson(teacher, c2, "Food", 1);
		UUID i2 = createGapFillItem(teacher, createPart(teacher, lesson2, "Fruit", 1), "Pears", 1, 1, gap("pear"));
		UUID i3 = createGapFillItem(teacher, createPart(teacher, lesson1, "More", 2), "Dogs", 1, 1, gap("dog"));
		createAnswer(anna, i1, "unchecked", "[\"first\"]");

		// when the test inserts, directly into the database, a second row (Anna, I1, C1), a row (Anna, I2, C2), a row (Anna, an unknown item id, C1) and a row (Anna, a new item I3 of C1, C1) with the result "maybe"
		List<String> failures = new ArrayList<>();
		failures.add(tryInsert(anna, i1, c1, "correct"));
		failures.add(tryInsert(anna, i2, c2, "correct"));
		failures.add(tryInsert(anna, UUID.randomUUID(), c1, "correct"));
		failures.add(tryInsert(anna, i3, c1, "maybe"));

		// then all four inserts are refused by the database
		// by the key (23505), the assignment FK (23503), the item FK (23503) and the result check (23514)
		assertEquals(List.of("23505", "23503", "23503", "23514"), failures);
		// and the table still has exactly the one row with the result unchecked
		List<AnswerRow> rows = readAnswers();
		assertEquals(1, rows.size());
		assertEquals("unchecked", rows.get(0).result());
	}
}
