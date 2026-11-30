package com.teachdash.studentcontent.api.dto;

import java.util.UUID;

/** STUB (change student-lesson-view, task 1.1): shape only, not used until pass 2. */
public record StudentItemResponse(
		UUID id,
		String type,
		String title,
		Object content) {
}
