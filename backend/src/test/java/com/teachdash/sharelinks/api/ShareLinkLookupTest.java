package com.teachdash.sharelinks.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.common.TokenGenerator;
import com.teachdash.sharelinks.domain.ShareTarget;
import com.teachdash.sharelinks.support.ShareLinksApiTest;

/** R3: the lookup by token, called on the service because it has no endpoint. */
class ShareLinkLookupTest extends ShareLinksApiTest {

	@Test
	@DisplayName("[content-sharing/R3-S7] The lookup returns the target and its owner for a valid token")
	void theLookupReturnsTheTargetAndItsOwner() {
		// given teacher A with the course "English B1" (link C1) with the lesson "Greetings" (link G1), the course "Литература 9 класс" with the lesson "Басни Крылова" (link K1), the students "Анна Иванова" and "Борис" assigned with answers and lesson access, and teacher B with a course and a link C2
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID russian = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, russian, "Басни Крылова", 1);
		UUID foreign = createCourse(teacherB, "Грамматика", "ru", null);
		String c1 = insertCourseLink(teacherA, english);
		String g1 = insertLessonLink(teacherA, greetings);
		String k1 = insertLessonLink(teacherA, fables);
		String c2 = insertCourseLink(teacherB, foreign);
		UUID anna = createUser("STUDENT", "Анна Иванова", "anna@example.com", "student-pass-1", true, "ru");
		UUID boris = createUser("STUDENT", "Борис", "boris@example.com", "student-pass-1", true, "ru");
		for (UUID student : List.of(anna, boris)) {
			assignStudent(teacherA, student);
			assignCourse(english, student);
			jdbc.sql("""
					insert into lesson_access (course_id, student_id, lesson_id, opened_at)
					values (:course, :student, :lesson, now())
					""")
					.param("course", english).param("student", student).param("lesson", greetings).update();
		}
		UUID part = createPart(teacherA, greetings, "Hello", 1);
		UUID item = createItem(teacherA, part, "free_text", "{\"prompt\":\"Привет\"}", 1);
		jdbc.sql("""
				insert into answers (student_id, item_id, course_id, item_type, result, answer, item_version,
				                     item_snapshot, submitted_at)
				values (:student, :item, :course, 'free_text', 'unchecked', cast('["Привет"]' as jsonb), 1,
				        cast('{}' as jsonb), now())
				""")
				.param("student", anna).param("item", item).param("course", english).update();

		// when the lookup is run for the tokens of C1, G1, K1 and C2
		var courseTarget = lookup(c1);
		var greetingsTarget = lookup(g1);
		var fablesTarget = lookup(k1);
		var foreignTarget = lookup(c2);

		// then C1 gives kind course, the id of "English B1", no lesson id and teacher A
		assertEquals(new ShareTarget(ShareTarget.Kind.COURSE, english, null, teacherA), courseTarget.orElse(null));
		// and G1 gives kind lesson, the id of "Greetings", the id of "English B1" as the course and teacher A
		assertEquals(new ShareTarget(ShareTarget.Kind.LESSON, english, greetings, teacherA),
				greetingsTarget.orElse(null));
		// and K1 gives kind lesson, the id of "Басни Крылова", the course "Литература 9 класс" and teacher A
		assertEquals(new ShareTarget(ShareTarget.Kind.LESSON, russian, fables, teacherA), fablesTarget.orElse(null));
		// and C2 gives teacher B's course and teacher B
		assertEquals(new ShareTarget(ShareTarget.Kind.COURSE, foreign, null, teacherB), foreignTarget.orElse(null));
		// and each result has exactly the fields kind, course id, lesson id and owner teacher id
		assertEquals(List.of("kind", "courseId", "lessonId", "teacherId"),
				Arrays.stream(ShareTarget.class.getRecordComponents()).map(c -> c.getName()).toList());
	}

	@Test
	@DisplayName("[content-sharing/R3-S8] The lookup finds nothing for an unknown, blank, revoked or inactive-owner token")
	void theLookupFindsNothingForAnUnknownBlankRevokedOrInactiveOwnerToken() {
		// given teacher A with a course link C1 (regenerated once, so C0 is the old one), a lesson link L1 (then disabled), and teacher B who is deactivated with a link row stored directly for them
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createUser("TEACHER", "Teacher", "b@example.com", "teacher-pass-1", false);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID foreign = createCourse(teacherB, "Грамматика", "ru", null);
		String c0 = insertCourseLink(teacherA, course);
		String c1 = TokenGenerator.generate();
		jdbc.sql("update share_links set token_hash = :hash where course_id = :course")
				.param("hash", sha256Hex(c1)).param("course", course).update();
		String l1 = insertLessonLink(teacherA, lesson);
		jdbc.sql("delete from share_links where lesson_id = :lesson").param("lesson", lesson).update();
		String inactive = insertCourseLink(teacherB, foreign);

		// when the lookup is run for the tokens of C0, L1 and teacher B's link, for a random 43-character token, for an empty string and for a blank string
		var lookups = List.of(
				lookup(c0),
				lookup(l1),
				lookup(inactive),
				lookup(TokenGenerator.generate()),
				lookup(""),
				lookup("   "));

		// then every lookup finds nothing
		for (var target : lookups) {
			assertEquals(java.util.Optional.empty(), target);
		}
		// and C1's token still finds the course
		assertFoundCourse(c1, course, teacherA);
	}
}
