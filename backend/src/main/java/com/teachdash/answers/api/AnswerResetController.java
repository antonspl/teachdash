package com.teachdash.answers.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.answers.domain.AnswerResetService;

@RestController
class AnswerResetController {

	private final AnswerResetService reset;

	AnswerResetController(AnswerResetService reset) {
		this.reset = reset;
	}

	@DeleteMapping("/api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/items/{itemId}/answer")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void resetItem(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			@PathVariable UUID lessonId,
			@PathVariable UUID itemId,
			Principal principal) {
		reset.resetItem(UUID.fromString(principal.getName()), courseId, studentId, lessonId, itemId);
	}

	@DeleteMapping("/api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/answers")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void resetLesson(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			@PathVariable UUID lessonId,
			Principal principal) {
		reset.resetLesson(UUID.fromString(principal.getName()), courseId, studentId, lessonId);
	}
}
