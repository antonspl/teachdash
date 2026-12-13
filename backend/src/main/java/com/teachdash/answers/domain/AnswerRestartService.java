package com.teachdash.answers.domain;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.answers.persistence.AnswerRepository;
import com.teachdash.answers.persistence.AnswerRepository.AnswerableItem;
import com.teachdash.common.ApiException;
import com.teachdash.items.domain.ItemType;
import com.teachdash.items.domain.ItemTypeRegistry;
import com.teachdash.media.domain.AnswerMediaService;

@Service
public class AnswerRestartService {

	private final AnswerRepository answers;

	private final ItemTypeRegistry registry;

	private final AnswerMediaService answerMedia;

	AnswerRestartService(AnswerRepository answers, ItemTypeRegistry registry, AnswerMediaService answerMedia) {
		this.answers = answers;
		this.registry = registry;
		this.answerMedia = answerMedia;
	}

	@Transactional
	public void restartItem(UUID studentId, UUID courseId, UUID lessonId, UUID itemId) {
		lockLesson(studentId, courseId, lessonId);
		AnswerableItem item = answers.findItemInLesson(lessonId, itemId).orElseThrow(ApiException::notFound);
		registry.find(item.type()).filter(ItemType::answerable).orElseThrow(ApiException::notFound);
		answerMedia.replaceLinks(studentId, itemId, List.of());
		answers.deleteByStudentAndItem(studentId, itemId);
	}

	@Transactional
	public void restartLesson(UUID studentId, UUID courseId, UUID lessonId) {
		lockLesson(studentId, courseId, lessonId);
		answerMedia.deleteLinksOfLesson(studentId, lessonId);
		answers.deleteByStudentAndLesson(studentId, lessonId);
	}

	/** The lock order of the submit: teacher, student, assignment, then the access row. */
	private void lockLesson(UUID studentId, UUID courseId, UUID lessonId) {
		answerMedia.lockTeacherAndStudent(studentId);
		if (!answers.lockAssignment(studentId, courseId) || !answers.lockOpenLesson(studentId, courseId, lessonId)) {
			throw ApiException.notFound();
		}
	}
}
