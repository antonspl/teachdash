package com.teachdash.answers.api;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class AnswerController {

	// STUB: pass 2 replaces this with the submit service
	@PutMapping("/api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void submit(@PathVariable UUID courseId, @PathVariable UUID lessonId, @PathVariable UUID itemId) {
	}
}
