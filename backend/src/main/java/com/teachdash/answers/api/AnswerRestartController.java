package com.teachdash.answers.api;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.common.ApiException;

// STUB (pass 1): both endpoints answer 501 and do no work; pass 2 rewrites it with the restart service.
@RestController
class AnswerRestartController {

	@DeleteMapping("/api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer")
	void restartItem(@PathVariable UUID courseId, @PathVariable UUID lessonId, @PathVariable UUID itemId) {
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}

	@DeleteMapping("/api/student/courses/{courseId}/lessons/{lessonId}/answers")
	void restartLesson(@PathVariable UUID courseId, @PathVariable UUID lessonId) {
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
