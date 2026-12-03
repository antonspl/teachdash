package com.teachdash.studentcontent.domain;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.teachdash.common.ApiException;
import com.teachdash.studentcontent.persistence.StudentContentRepository;
import com.teachdash.studentcontent.persistence.StudentContentRepository.LessonListRow;

@Service
public class StudentCourseService {

	public record StudentCourse(
			UUID id,
			String title,
			String instructionLanguage,
			String targetLanguage) {
	}

	public record StudentLessonListItem(
			UUID id,
			String title,
			boolean open) {
	}

	private final StudentContentRepository content;

	StudentCourseService(StudentContentRepository content) {
		this.content = content;
	}

	public List<StudentCourse> listCourses(UUID studentId) {
		return content.findAssignedCourses(studentId).stream()
				.map(row -> new StudentCourse(row.id(), row.title(), row.instructionLanguage(), row.targetLanguage()))
				.toList();
	}

	public List<StudentLessonListItem> listLessons(UUID studentId, UUID courseId) {
		List<LessonListRow> rows = content.findLessonList(studentId, courseId);
		if (rows.isEmpty()) {
			throw ApiException.notFound();
		}
		if (rows.get(0).lessonId() == null) {
			return List.of();
		}
		return rows.stream()
				.map(row -> new StudentLessonListItem(row.lessonId(), row.lessonTitle(), row.open()))
				.toList();
	}
}
