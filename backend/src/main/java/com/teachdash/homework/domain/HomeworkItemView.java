package com.teachdash.homework.domain;

import java.util.UUID;

import com.teachdash.answers.domain.AnswerReadService.TeacherAnswer;

public record HomeworkItemView(
		UUID itemId,
		UUID lessonId,
		String lessonTitle,
		String type,
		String title,
		String state,
		TeacherAnswer answer) {

	public HomeworkItemView withAnswer(TeacherAnswer withAnswer) {
		return new HomeworkItemView(itemId, lessonId, lessonTitle, type, title, state, withAnswer);
	}
}
