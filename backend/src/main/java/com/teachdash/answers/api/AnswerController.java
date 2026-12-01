package com.teachdash.answers.api;

import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.util.UUID;

import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.answers.api.dto.AnswerResponse;
import com.teachdash.answers.domain.AnswerService;

@RestController
class AnswerController {

	private final AnswerService answers;

	AnswerController(AnswerService answers) {
		this.answers = answers;
	}

	/** The body is read as text whatever its content type; the service parses it after the lookup. */
	@PutMapping("/api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer")
	AnswerResponse submit(
			@PathVariable UUID courseId,
			@PathVariable UUID lessonId,
			@PathVariable UUID itemId,
			@RequestBody(required = false) byte[] body,
			Principal principal) {
		UUID studentId = UUID.fromString(principal.getName());
		String text = body == null ? "" : new String(body, StandardCharsets.UTF_8);
		AnswerService.Submitted submitted = answers.submit(studentId, courseId, lessonId, itemId, text);
		return new AnswerResponse(submitted.itemId(), submitted.result(), submitted.submittedAt());
	}
}
