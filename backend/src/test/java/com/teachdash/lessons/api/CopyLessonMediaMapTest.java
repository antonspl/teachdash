package com.teachdash.lessons.api;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import com.teachdash.lessons.domain.LessonCopier;
import com.teachdash.lessons.support.LessonCopyApiTest;

/** The copy with a media id map fails closed when the map misses an id, and then writes nothing. */
class CopyLessonMediaMapTest extends LessonCopyApiTest {

	@Autowired
	private LessonCopier copier;

	@Test
	@DisplayName("A payload id with no map entry fails the copy and rolls it back")
	void aPayloadIdWithNoEntryFailsTheCopy() {
		// given a lesson with an image item and a map with no entry for its file
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID lesson = createLesson(teacher, course, "Pictures", 1);
		UUID part = createPart(teacher, lesson, "Look", 1);
		var file = storedFile(teacher, 10, java.time.Duration.ZERO);
		imageItem(teacher, part, file.id(), 1);
		long lessons = countRows("lessons");
		long items = countRows("items");
		long links = countRows("item_media");

		// when the lesson is copied with the incomplete map
		// then it fails and nothing is written
		assertThatThrownBy(() -> copier.copy(lesson, teacher, course, teacher, Map.of()))
				.isInstanceOf(IllegalStateException.class);
		assertEquals(lessons, countRows("lessons"));
		assertEquals(items, countRows("items"));
		assertEquals(links, countRows("item_media"));
	}

	@Test
	@DisplayName("An item_media row with no map entry fails the copy and rolls it back")
	void anItemMediaRowWithNoEntryFailsTheCopy() {
		// given an image item whose payload id is mapped but which also links a second file with no entry
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID lesson = createLesson(teacher, course, "Pictures", 1);
		UUID part = createPart(teacher, lesson, "Look", 1);
		var mapped = storedFile(teacher, 10, java.time.Duration.ZERO);
		var copyOfMapped = storedFile(teacher, 10, java.time.Duration.ZERO);
		var unmapped = storedFile(teacher, 10, java.time.Duration.ZERO);
		UUID item = imageItem(teacher, part, mapped.id(), 1);
		link(item, unmapped.id());
		long lessons = countRows("lessons");
		long items = countRows("items");
		long links = countRows("item_media");

		// when the lesson is copied
		// then it fails and nothing is written
		assertThatThrownBy(() -> copier.copy(lesson, teacher, course, teacher, Map.of(mapped.id(), copyOfMapped.id())))
				.isInstanceOf(RuntimeException.class);
		assertEquals(lessons, countRows("lessons"));
		assertEquals(items, countRows("items"));
		assertEquals(links, countRows("item_media"));
	}
}
