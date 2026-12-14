package com.teachdash.homework.api.dto;

import java.util.UUID;

import com.teachdash.answers.api.dto.TeacherAnswerResponse;

public record HomeworkItemResponse(
		UUID itemId,
		UUID lessonId,
		String lessonTitle,
		String type,
		String title,
		String state,
		TeacherAnswerResponse answer) {
}
