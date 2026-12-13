package com.teachdash.homework.domain;

import java.util.UUID;

public record HomeworkItemView(
		UUID itemId,
		UUID lessonId,
		String lessonTitle,
		String type,
		String title,
		String state) {
}
