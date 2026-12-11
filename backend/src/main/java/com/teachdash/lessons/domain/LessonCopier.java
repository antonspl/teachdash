package com.teachdash.lessons.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.common.ApiException;
import com.teachdash.items.persistence.ItemRepository;
import com.teachdash.lessons.persistence.LessonRepository;
import com.teachdash.parts.persistence.PartRepository;

/**
 * Copies a lesson with its parts, items and media references to the end of a course.
 * The caller has already authorised the source lesson and the target course.
 */
@Component
public class LessonCopier {

	private final LessonRepository lessons;

	private final PartRepository parts;

	private final ItemRepository items;

	private final Clock clock;

	LessonCopier(LessonRepository lessons, PartRepository parts, ItemRepository items, Clock clock) {
		this.lessons = lessons;
		this.parts = parts;
		this.items = items;
		this.clock = clock;
	}

	@Transactional
	public Lesson copy(UUID sourceLessonId, UUID sourceTeacherId, UUID targetCourseId, UUID targetTeacherId) {
		String title = lessons.findTitle(sourceLessonId, sourceTeacherId).orElseThrow(ApiException::notFound);
		Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
		UUID id = UUID.randomUUID();
		int position = lessons.insertAtEnd(id, targetTeacherId, targetCourseId, title, now);
		parts.copyForLesson(sourceLessonId, sourceTeacherId, id, targetTeacherId, now);
		items.copyForLesson(sourceLessonId, sourceTeacherId, id, targetTeacherId, now);
		items.copyMediaForLesson(sourceLessonId, sourceTeacherId, id, targetTeacherId);
		return new Lesson(id, targetTeacherId, title, position, now, now);
	}
}
