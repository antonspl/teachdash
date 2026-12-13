package com.teachdash.answers.api;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.answers.domain.AnswerVerdictService;
import com.teachdash.common.ApiException;

import jakarta.servlet.http.HttpServletRequest;

/** STUB (pass 1): the endpoint exists and answers 501 through the stub service. */
@RestController
class AnswerVerdictController {

	private static final int MAX_BODY_BYTES = 64 * 1024;

	private static final String PATH = "/api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/items/{itemId}/answer/verdict";

	private final AnswerVerdictService verdicts;

	AnswerVerdictController(AnswerVerdictService verdicts) {
		this.verdicts = verdicts;
	}

	@PutMapping(PATH)
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void set(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			@PathVariable UUID lessonId,
			@PathVariable UUID itemId,
			HttpServletRequest request,
			Principal principal) {
		String text = new String(readBody(request), StandardCharsets.UTF_8);
		verdicts.set(UUID.fromString(principal.getName()), courseId, studentId, lessonId, itemId, text);
	}

	@DeleteMapping(PATH)
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void clear(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			@PathVariable UUID lessonId,
			@PathVariable UUID itemId,
			Principal principal) {
		verdicts.clear(UUID.fromString(principal.getName()), courseId, studentId, lessonId, itemId);
	}

	private static byte[] readBody(HttpServletRequest request) {
		try {
			byte[] body = request.getInputStream().readNBytes(MAX_BODY_BYTES + 1);
			if (body.length > MAX_BODY_BYTES) {
				throw ApiException.fileTooLarge(MAX_BODY_BYTES);
			}
			return body;
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
