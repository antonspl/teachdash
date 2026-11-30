package com.teachdash.studentcontent.api;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** STUB (change student-lesson-view, task 1.1): the endpoint returns 501 until pass 2. */
@RestController
class StudentLessonController {

	@GetMapping("/api/student/courses/{courseId}/lessons/{lessonId}")
	ResponseEntity<Void> read(@PathVariable UUID courseId, @PathVariable UUID lessonId) {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}
}
