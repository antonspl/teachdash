package com.teachdash.answers.api;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

// STUB: pass 2 replaces both methods with the real reads.
@RestController
class AnswerReadController {

	@GetMapping("/api/student/courses/{courseId}/lessons/{lessonId}/answers")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void studentAnswers(@PathVariable UUID courseId, @PathVariable UUID lessonId) {
	}

	@GetMapping("/api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/answers")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void teacherAnswers(@PathVariable UUID courseId, @PathVariable UUID studentId, @PathVariable UUID lessonId) {
	}
}
