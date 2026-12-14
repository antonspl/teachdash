package com.teachdash.lessonaccess.api.dto;

import java.time.Instant;
import java.util.UUID;

import com.teachdash.lessonaccess.domain.LessonAccessStudent;

public record LessonStudentAccessResponse(
		UUID id,
		String name,
		boolean open,
		Instant openedAt) {

	public static LessonStudentAccessResponse from(LessonAccessStudent student) {
		return new LessonStudentAccessResponse(
				student.id(),
				student.name(),
				student.openedAt() != null,
				student.openedAt());
	}
}
