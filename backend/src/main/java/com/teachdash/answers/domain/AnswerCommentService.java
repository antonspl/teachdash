package com.teachdash.answers.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.answers.persistence.AnswerCommentRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.items.domain.AnswerText;

import tools.jackson.databind.JsonNode;

@Service
public class AnswerCommentService {

	private static final int MAX_TEXT_LENGTH = 2000;

	private final AnswerLookup lookup;

	private final AnswerCommentRepository comments;

	private final AnswerService answerService;

	private final Clock clock;

	AnswerCommentService(
			AnswerLookup lookup,
			AnswerCommentRepository comments,
			AnswerService answerService,
			Clock clock) {
		this.lookup = lookup;
		this.comments = comments;
		this.answerService = answerService;
		this.clock = clock;
	}

	@Transactional
	public void set(UUID teacherId, UUID courseId, UUID studentId, UUID lessonId, UUID itemId, String body) {
		lookup.lockAndFind(teacherId, courseId, studentId, lessonId, itemId);
		Input input = parseInput(body);
		Instant now = Instant.now(clock).truncatedTo(ChronoUnit.MILLIS);
		if (!comments.setComment(studentId, itemId, input.text(), now, input.submittedAt())) {
			throw new ApiException(HttpStatus.CONFLICT, "ANSWER_CHANGED");
		}
	}

	@Transactional
	public void clear(UUID teacherId, UUID courseId, UUID studentId, UUID lessonId, UUID itemId) {
		lookup.lockAndFind(teacherId, courseId, studentId, lessonId, itemId);
		comments.clearComment(studentId, itemId);
	}

	private record Input(
			String text,
			Instant submittedAt) {
	}

	private Input parseInput(String body) {
		JsonNode node = answerService.parse(body);
		List<FieldErrorDetail> errors = new ArrayList<>();
		Instant submittedAt = null;
		JsonNode submittedAtNode = AnswerLookup.property(node, "submittedAt");
		if (submittedAtNode == null) {
			errors.add(new FieldErrorDetail("submittedAt", FieldErrorCodes.REQUIRED));
		}
		else {
			submittedAt = AnswerLookup.parseInstant(submittedAtNode);
			if (submittedAt == null) {
				errors.add(new FieldErrorDetail("submittedAt", FieldErrorCodes.INVALID_FORMAT));
			}
		}
		String text = null;
		JsonNode textNode = AnswerLookup.property(node, "text");
		if (textNode == null) {
			errors.add(new FieldErrorDetail("text", FieldErrorCodes.REQUIRED));
		}
		else if (!textNode.isString()) {
			errors.add(new FieldErrorDetail("text", FieldErrorCodes.INVALID_TYPE));
		}
		else {
			text = textNode.asString();
			String code = textCode(text);
			if (code != null) {
				errors.add(new FieldErrorDetail("text", code));
			}
		}
		if (!errors.isEmpty()) {
			throw ApiException.fields(errors);
		}
		return new Input(text, submittedAt);
	}

	private static String textCode(String text) {
		if (AnswerText.isBlank(text)) {
			return FieldErrorCodes.REQUIRED;
		}
		if (text.length() > MAX_TEXT_LENGTH) {
			return FieldErrorCodes.TOO_LONG;
		}
		if (AnswerText.hasForbiddenCharacter(text)) {
			return FieldErrorCodes.INVALID_FORMAT;
		}
		return null;
	}
}
