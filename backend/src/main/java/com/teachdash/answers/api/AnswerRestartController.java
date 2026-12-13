package com.teachdash.answers.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.answers.domain.AnswerRestartService;

@RestController
class AnswerRestartController {

	private final AnswerRestartService restart;

	AnswerRestartController(AnswerRestartService restart) {
		this.restart = restart;
	}

	@DeleteMapping("/api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void restartItem(
			@PathVariable UUID courseId,
			@PathVariable UUID lessonId,
			@PathVariable UUID itemId,
			Principal principal) {
		restart.restartItem(UUID.fromString(principal.getName()), courseId, lessonId, itemId);
	}

	@DeleteMapping("/api/student/courses/{courseId}/lessons/{lessonId}/answers")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void restartLesson(@PathVariable UUID courseId, @PathVariable UUID lessonId, Principal principal) {
		restart.restartLesson(UUID.fromString(principal.getName()), courseId, lessonId);
	}
}
