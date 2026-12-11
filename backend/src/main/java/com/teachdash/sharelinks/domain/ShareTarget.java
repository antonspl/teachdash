package com.teachdash.sharelinks.domain;

import java.util.UUID;

/** What a share link points to, and its owner; for a lesson link the course id is the lesson's course. */
public record ShareTarget(
		Kind kind,
		UUID courseId,
		UUID lessonId,
		UUID teacherId) {

	public enum Kind {
		COURSE,
		LESSON
	}
}
