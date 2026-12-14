package com.teachdash.homework.domain;

import java.util.List;

public record StudentHomeworkView(
		StudentHomeworkHead head,
		List<StudentHomeworkItem> items) {
}
