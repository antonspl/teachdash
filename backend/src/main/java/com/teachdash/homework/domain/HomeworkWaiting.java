package com.teachdash.homework.domain;

import java.util.List;
import java.util.UUID;

/** The count of homework waiting for review, nested by student and course. */
public record HomeworkWaiting(
		int total,
		List<Student> students) {

	public record Student(
			UUID studentId,
			int count,
			List<Course> courses) {
	}

	public record Course(
			UUID courseId,
			String courseTitle,
			int count) {
	}
}
