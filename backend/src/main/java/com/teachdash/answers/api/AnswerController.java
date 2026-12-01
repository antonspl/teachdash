package com.teachdash.answers.api;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.util.UUID;

import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.answers.api.dto.AnswerResponse;
import com.teachdash.answers.domain.AnswerService;
import com.teachdash.common.ApiException;

import jakarta.servlet.http.HttpServletRequest;

@RestController
class AnswerController {

	private final AnswerService answers;

	AnswerController(AnswerService answers) {
		this.answers = answers;
	}

	private static final int MAX_BODY_BYTES = 64 * 1024;

	/** The body is read as text whatever its content type, at most 64 KiB; the service parses it after the lookup. */
	@PutMapping("/api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer")
	AnswerResponse submit(
			@PathVariable UUID courseId,
			@PathVariable UUID lessonId,
			@PathVariable UUID itemId,
			HttpServletRequest request,
			Principal principal) {
		UUID studentId = UUID.fromString(principal.getName());
		String text = new String(readBody(request), StandardCharsets.UTF_8);
		AnswerService.Submitted submitted = answers.submit(studentId, courseId, lessonId, itemId, text);
		return new AnswerResponse(submitted.itemId(), submitted.result(), submitted.submittedAt());
	}

	/** Reads at most one byte more than the limit, so a larger body is never buffered whole. */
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
