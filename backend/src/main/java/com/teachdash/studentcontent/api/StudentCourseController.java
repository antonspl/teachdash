package com.teachdash.studentcontent.api;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
class StudentCourseController {

	// STUB (pass 1): returns 501; pass 2 rewrites it.
	@GetMapping("/api/student/courses")
	ResponseEntity<Void> courses() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}

	// STUB (pass 1): returns 501; pass 2 rewrites it.
	@GetMapping("/api/student/courses/{courseId}/lessons")
	ResponseEntity<Void> lessons(@PathVariable UUID courseId) {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}
}
