package com.teachdash.lessons.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.common.ApiException;
import com.teachdash.items.domain.Item;
import com.teachdash.items.domain.ItemMediaRewriter;
import com.teachdash.items.persistence.ItemRepository;
import com.teachdash.lessons.persistence.LessonRepository;
import com.teachdash.parts.persistence.PartRepository;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Copies a lesson with its parts, items and media references to the end of a course.
 * The caller has already authorised the source lesson and the target course.
 */
@Component
public class LessonCopier {

	private final LessonRepository lessons;

	private final PartRepository parts;

	private final ItemRepository items;

	private final ItemMediaRewriter rewriter;

	private final JsonMapper mapper;

	private final Clock clock;

	LessonCopier(LessonRepository lessons, PartRepository parts, ItemRepository items, ItemMediaRewriter rewriter,
			JsonMapper mapper, Clock clock) {
		this.rewriter = rewriter;
		this.mapper = mapper;
		this.lessons = lessons;
		this.parts = parts;
		this.items = items;
		this.clock = clock;
	}

	@Transactional
	public Lesson copy(UUID sourceLessonId, UUID sourceTeacherId, UUID targetCourseId, UUID targetTeacherId) {
		Lesson lesson = copyContent(sourceLessonId, sourceTeacherId, targetCourseId, targetTeacherId);
		items.copyMediaForLesson(sourceLessonId, sourceTeacherId, lesson.id(), targetTeacherId);
		return lesson;
	}

	/**
	 * The copy of a lesson whose media files were copied into new files of the target teacher: {@code mediaIds} maps
	 * every source media id to its copy. Payloads and item_media rows get the new ids; a media id without an entry
	 * fails the copy instead of staying in it.
	 */
	@Transactional
	public Lesson copy(UUID sourceLessonId, UUID sourceTeacherId, UUID targetCourseId, UUID targetTeacherId,
			Map<UUID, UUID> mediaIds) {
		Lesson lesson = copyContent(sourceLessonId, sourceTeacherId, targetCourseId, targetTeacherId);
		remapMedia(sourceLessonId, sourceTeacherId, lesson.id(), targetTeacherId, mediaIds);
		return lesson;
	}

	/**
	 * Copies every lesson of a course into a new course of the target teacher, in the source order with the source
	 * positions and titles. {@code mediaIds} is as in the lesson copy and serves all lessons.
	 */
	@Transactional
	public int copyCourse(UUID sourceCourseId, UUID sourceTeacherId, UUID targetCourseId, UUID targetTeacherId,
			Map<UUID, UUID> mediaIds) {
		List<Lesson> sources = lessons.findByCourse(sourceCourseId, sourceTeacherId);
		for (Lesson source : sources) {
			Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
			UUID id = UUID.randomUUID();
			lessons.insertAtPosition(id, targetTeacherId, targetCourseId, source.title(), source.position(), now);
			copyChildren(source.id(), sourceTeacherId, id, targetTeacherId, now);
			remapMedia(source.id(), sourceTeacherId, id, targetTeacherId, mediaIds);
		}
		return sources.size();
	}

	private void remapMedia(UUID sourceLessonId, UUID sourceTeacherId, UUID newLessonId, UUID targetTeacherId,
			Map<UUID, UUID> mediaIds) {
		for (Item item : items.findByLesson(newLessonId, targetTeacherId)) {
			JsonNode rewritten = rewriter.rewrite(item.type(), item.payload(), mediaIds);
			if (!rewritten.equals(item.payload())) {
				items.setPayload(item.id(), targetTeacherId, mapper.writeValueAsString(rewritten));
			}
		}
		items.copyMediaForLesson(sourceLessonId, sourceTeacherId, newLessonId, targetTeacherId, mediaIds);
	}

	private Lesson copyContent(UUID sourceLessonId, UUID sourceTeacherId, UUID targetCourseId, UUID targetTeacherId) {
		String title = lessons.findTitle(sourceLessonId, sourceTeacherId).orElseThrow(ApiException::notFound);
		Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
		UUID id = UUID.randomUUID();
		int position = lessons.insertAtEnd(id, targetTeacherId, targetCourseId, title, now);
		copyChildren(sourceLessonId, sourceTeacherId, id, targetTeacherId, now);
		return new Lesson(id, targetTeacherId, title, position, now, now);
	}

	private void copyChildren(UUID sourceLessonId, UUID sourceTeacherId, UUID newLessonId, UUID targetTeacherId,
			Instant now) {
		parts.copyForLesson(sourceLessonId, sourceTeacherId, newLessonId, targetTeacherId, now);
		items.copyForLesson(sourceLessonId, sourceTeacherId, newLessonId, targetTeacherId, now);
	}
}
