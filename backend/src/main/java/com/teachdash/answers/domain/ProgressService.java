package com.teachdash.answers.domain;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.teachdash.answers.persistence.AnswerReadRepository;
import com.teachdash.answers.persistence.AnswerReadRepository.LessonCountsRow;
import com.teachdash.common.ApiException;
import com.teachdash.items.domain.ItemTypeRegistry;

@Service
public class ProgressService {

	public record Counts(
			int answerable,
			int correct,
			int wrong,
			int unchecked,
			int unanswered) {
	}

	public record LessonProgress(
			UUID lessonId,
			String title,
			int position,
			boolean open,
			Counts counts) {
	}

	public record Progress(
			List<LessonProgress> lessons,
			Counts total) {
	}

	private final AnswerReadRepository answers;

	private final ItemTypeRegistry registry;

	ProgressService(AnswerReadRepository answers, ItemTypeRegistry registry) {
		this.answers = answers;
		this.registry = registry;
	}

	public Progress readForTeacher(UUID teacherId, UUID courseId, UUID studentId) {
		if (!answers.teacherSeesStudent(teacherId, courseId, studentId)) {
			throw ApiException.notFound();
		}
		List<LessonProgress> lessons = answers.countByLesson(studentId, courseId, registry.answerableCodes()).stream()
				.map(row -> new LessonProgress(row.lessonId(), row.title(), row.position(), row.open(), counts(row)))
				.toList();
		return new Progress(lessons, total(lessons));
	}

	/** Lessons that are not open keep their row, but add nothing to the total. */
	public Progress readForStudent(UUID studentId, UUID courseId) {
		if (!answers.studentAssigned(studentId, courseId)) {
			throw ApiException.notFound();
		}
		List<LessonProgress> lessons = answers.countByLesson(studentId, courseId, registry.answerableCodes()).stream()
				.map(row -> new LessonProgress(row.lessonId(), row.title(), row.position(), row.open(), counts(row)))
				.toList();
		return new Progress(lessons, total(lessons.stream().filter(LessonProgress::open).toList()));
	}

	private static Counts counts(LessonCountsRow row) {
		return new Counts(
				row.answerable(),
				row.correct(),
				row.wrong(),
				row.unchecked(),
				row.answerable() - row.correct() - row.wrong() - row.unchecked());
	}

	private static Counts total(List<LessonProgress> lessons) {
		int answerable = 0;
		int correct = 0;
		int wrong = 0;
		int unchecked = 0;
		int unanswered = 0;
		for (LessonProgress lesson : lessons) {
			Counts c = lesson.counts();
			answerable += c.answerable();
			correct += c.correct();
			wrong += c.wrong();
			unchecked += c.unchecked();
			unanswered += c.unanswered();
		}
		return new Counts(answerable, correct, wrong, unchecked, unanswered);
	}
}
