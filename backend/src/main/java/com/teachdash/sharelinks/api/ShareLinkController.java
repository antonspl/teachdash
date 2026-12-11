package com.teachdash.sharelinks.api;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
class ShareLinkController {

	// STUB: the six mappings return 501; pass 2 replaces them with the real controller (content-sharing R1, R2).
	@GetMapping("/api/teacher/courses/{courseId}/share-link")
	void viewCourse(@PathVariable UUID courseId) {
		throw notImplemented();
	}

	@PostMapping("/api/teacher/courses/{courseId}/share-link")
	void createCourse(@PathVariable UUID courseId) {
		throw notImplemented();
	}

	@DeleteMapping("/api/teacher/courses/{courseId}/share-link")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void disableCourse(@PathVariable UUID courseId) {
		throw notImplemented();
	}

	@GetMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/share-link")
	void viewLesson(@PathVariable UUID courseId, @PathVariable UUID lessonId) {
		throw notImplemented();
	}

	@PostMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/share-link")
	void createLesson(@PathVariable UUID courseId, @PathVariable UUID lessonId) {
		throw notImplemented();
	}

	@DeleteMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/share-link")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void disableLesson(@PathVariable UUID courseId, @PathVariable UUID lessonId) {
		throw notImplemented();
	}

	private static ResponseStatusException notImplemented() {
		return new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED);
	}
}
