package com.teachdash.lessonaccess.api;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RestController;

/** STUB (change lesson-access, task 1.1): every endpoint returns 501 until pass 2. */
@RestController
class LessonAccessController {

	@PutMapping("/api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/access")
	ResponseEntity<Void> open(@PathVariable UUID courseId, @PathVariable UUID studentId, @PathVariable UUID lessonId) {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}

	@DeleteMapping("/api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/access")
	ResponseEntity<Void> close(@PathVariable UUID courseId, @PathVariable UUID studentId, @PathVariable UUID lessonId) {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}

	@GetMapping("/api/teacher/courses/{courseId}/students/{studentId}/lessons")
	ResponseEntity<Void> list(@PathVariable UUID courseId, @PathVariable UUID studentId) {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}
}
