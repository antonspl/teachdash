package com.teachdash.answers.persistence;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.answers.support.AnswersApiTest;
import com.teachdash.support.TestClient;

/** answers R1: an answer is deleted with its item, part, lesson, course, assignment, student and teacher. */
class AnswerCascadeTest extends AnswersApiTest {

	private static final String ANSWER = "[\"cat\"]";

	private UUID answeredItem(UUID teacher, UUID part, String title, int position, List<UUID> students) {
		UUID item = createGapFillItem(teacher, part, title, position, 1, gap("cat"));
		for (UUID student : students) {
			createAnswer(student, item, "correct", ANSWER);
		}
		return item;
	}

	private Set<String> keys(List<UUID> students, UUID... items) {
		Set<String> keys = new HashSet<>();
		for (UUID student : students) {
			for (UUID item : items) {
				keys.add(answerKey(student, item));
			}
		}
		return keys;
	}

	@Test
	@DisplayName("[answers/R1-S5] Deleting an item, a part, a lesson or a course deletes its answers only")
	void deletingAnItemAPartALessonOrACourseDeletesItsAnswersOnly() {
		// given teacher A with a course with two lessons, each with a part holding two gap-fill items, and students "Anna" and "Борис" assigned to it, each with an answer to every item
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID anna = assignedStudent(teacher, course, "Anna", "anna@example.com");
		UUID boris = assignedStudent(teacher, course, "Борис", "boris@example.com");
		List<UUID> students = List.of(anna, boris);
		UUID lesson1 = createLesson(teacher, course, "Greetings", 1);
		UUID part1 = createPart(teacher, lesson1, "Hello", 1);
		UUID item1 = answeredItem(teacher, part1, "One", 1, students);
		UUID item2 = answeredItem(teacher, part1, "Two", 2, students);
		UUID lesson2 = createLesson(teacher, course, "Food", 2);
		UUID part2 = createPart(teacher, lesson2, "Fruit", 1);
		UUID item3 = answeredItem(teacher, part2, "Three", 1, students);
		UUID item4 = answeredItem(teacher, part2, "Four", 2, students);
		// and a third lesson with a part holding one answered item
		UUID lesson3 = createLesson(teacher, course, "Colours", 3);
		UUID part3 = createPart(teacher, lesson3, "Red", 1);
		UUID item5 = answeredItem(teacher, part3, "Five", 1, students);
		// and a second course of teacher A with one answered item
		UUID course2 = createCourse(teacher, "English B2", "en", "en");
		assignCourse(course2, anna);
		UUID lessonOther = createLesson(teacher, course2, "Other", 1);
		UUID partOther = createPart(teacher, lessonOther, "Part", 1);
		UUID itemOther = answeredItem(teacher, partOther, "Other", 1, List.of(anna));
		TestClient client = loggedInAs("a@example.com");
		assertEquals(11, countAnswers());

		// when teacher A deletes one item, then one part, then one of the two first lessons, then the first course
		client.delete(itemUrl(course, lesson1, part1, item1)).then().statusCode(204);
		Set<String> afterItem = answerKeys();
		client.delete("/api/teacher/courses/" + course + "/lessons/" + lesson2 + "/parts/" + part2)
				.then().statusCode(204);
		Set<String> afterPart = answerKeys();
		client.delete("/api/teacher/courses/" + course + "/lessons/" + lesson1).then().statusCode(204);
		Set<String> afterLesson = answerKeys();
		jdbc.sql("delete from courses where id = :id").param("id", course).update();
		Set<String> afterCourse = answerKeys();

		// then after each step the rows of the deleted item, part, lesson and course are gone for both students and the rows of every other item are still there, unchanged
		Set<String> other = keys(List.of(anna), itemOther);
		Set<String> expectedAfterItem = keys(students, item2, item3, item4, item5);
		expectedAfterItem.addAll(other);
		assertEquals(expectedAfterItem, afterItem);
		Set<String> expectedAfterPart = keys(students, item2, item5);
		expectedAfterPart.addAll(other);
		assertEquals(expectedAfterPart, afterPart);
		Set<String> expectedAfterLesson = keys(students, item5);
		expectedAfterLesson.addAll(other);
		assertEquals(expectedAfterLesson, afterLesson);
		// and after the course delete the remaining items of the first course, including the third lesson's, are gone too, and only the answers in the second course are left
		assertEquals(other, afterCourse);
		assertEquals(1, countAnswers());
		assertNotNull(readAnswer(anna, itemOther));
		assertEquals(ANSWER, readAnswer(anna, itemOther).answer().replace(" ", ""));
	}

	@Test
	@DisplayName("[answers/R1-S6] Ending an assignment deletes that student's answers in the course only")
	void endingAnAssignmentDeletesThatStudentsAnswersInTheCourseOnly() {
		// given teacher A with two courses and the students "Anna" and "Борис", both assigned to both courses, each with an answer to an item in each course
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID anna = teacherStudent(teacher, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacher, "Борис", "boris@example.com");
		List<UUID> students = List.of(anna, boris);
		UUID course1 = createCourse(teacher, "English B1", "en", "en");
		UUID course2 = createCourse(teacher, "English B2", "en", "en");
		List<UUID> items = new ArrayList<>();
		for (UUID course : List.of(course1, course2)) {
			assignCourse(course, anna);
			assignCourse(course, boris);
			UUID lesson = createLesson(teacher, course, "Greetings", 1);
			UUID part = createPart(teacher, lesson, "Hello", 1);
			items.add(answeredItem(teacher, part, "Cats", 1, students));
		}
		TestClient client = loggedInAs("a@example.com");
		assertEquals(4, countAnswers());

		// when teacher A removes Anna's assignment to the first course
		var response = client.delete("/api/teacher/courses/" + course1 + "/students/" + anna);

		// then the removal is 204
		response.then().statusCode(204);
		// and Anna's answer in the first course is gone, and Anna's answer in the second course and both answers of Борис are still there
		Set<String> expected = Set.of(
				answerKey(anna, items.get(1)),
				answerKey(boris, items.get(0)),
				answerKey(boris, items.get(1)));
		assertEquals(expected, answerKeys());
	}

	@Test
	@DisplayName("[answers/R1-S7] Removing a student or deactivating the teacher deletes the answers")
	void removingAStudentOrDeactivatingTheTeacherDeletesTheAnswers() {
		// given teacher A with the students "Anna" and "Борис", both assigned to a course, each with an answer
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		UUID courseA = createCourse(teacherA, "English B1", "en", "en");
		assignCourse(courseA, anna);
		assignCourse(courseA, boris);
		UUID lessonA = createLesson(teacherA, courseA, "Greetings", 1);
		UUID partA = createPart(teacherA, lessonA, "Hello", 1);
		UUID itemA = answeredItem(teacherA, partA, "Cats", 1, List.of(anna, boris));
		// and teacher B with a student "Вера" with an answer
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID vera = teacherStudent(teacherB, "Вера", "vera@example.com");
		UUID courseB = createCourse(teacherB, "Грамматика", "ru", null);
		assignCourse(courseB, vera);
		UUID lessonB = createLesson(teacherB, courseB, "Глагол", 1);
		UUID partB = createPart(teacherB, lessonB, "Формы", 1);
		UUID itemB = answeredItem(teacherB, partB, "Кот", 1, List.of(vera));
		TestClient teacher = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();

		// when teacher A removes Anna from their students, and then the admin deactivates teacher A
		teacher.delete("/api/teacher/students/" + anna).then().statusCode(204);
		Set<String> afterRemoval = answerKeys();
		admin.post("/api/admin/teachers/" + teacherA + "/deactivate").then().statusCode(204);
		Set<String> afterDeactivation = answerKeys();

		// then after the first step Anna's answers are gone and the answers of Борис and Вера are still there
		assertEquals(Set.of(answerKey(boris, itemA), answerKey(vera, itemB)), afterRemoval);
		// and after the second step the answers of Борис are gone too, and Вера's answer is still there
		assertEquals(Set.of(answerKey(vera, itemB)), afterDeactivation);
	}
}
