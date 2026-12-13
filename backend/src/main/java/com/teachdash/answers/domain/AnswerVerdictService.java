package com.teachdash.answers.domain;

import java.time.Clock;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeFormatterBuilder;
import java.time.format.ResolverStyle;
import java.time.temporal.ChronoField;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.answers.persistence.AnswerRepository;
import com.teachdash.answers.persistence.AnswerVerdictRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.courses.persistence.CourseRepository;
import com.teachdash.items.domain.ItemType;
import com.teachdash.items.domain.ItemTypeRegistry;

import tools.jackson.databind.JsonNode;

@Service
public class AnswerVerdictService {

	private static final Set<String> RESULTS = Set.of("correct", "wrong");

	// Seconds are required, the fraction has 0 to 9 digits, the offset is Z or +-HH:mm.
	private static final DateTimeFormatter SUBMITTED_AT_FORMAT = new DateTimeFormatterBuilder()
			.appendPattern("uuuu-MM-dd'T'HH:mm:ss")
			.optionalStart()
			.appendFraction(ChronoField.NANO_OF_SECOND, 1, 9, true)
			.optionalEnd()
			.appendOffset("+HH:MM", "Z")
			.toFormatter()
			.withResolverStyle(ResolverStyle.STRICT);

	private final UserRepository users;

	private final CourseRepository courses;

	private final AnswerRepository answers;

	private final AnswerVerdictRepository verdicts;

	private final ItemTypeRegistry registry;

	private final AnswerService answerService;

	private final Clock clock;

	AnswerVerdictService(
			UserRepository users,
			CourseRepository courses,
			AnswerRepository answers,
			AnswerVerdictRepository verdicts,
			ItemTypeRegistry registry,
			AnswerService answerService,
			Clock clock) {
		this.users = users;
		this.courses = courses;
		this.answers = answers;
		this.verdicts = verdicts;
		this.registry = registry;
		this.answerService = answerService;
		this.clock = clock;
	}

	@Transactional
	public void set(UUID teacherId, UUID courseId, UUID studentId, UUID lessonId, UUID itemId, String body) {
		String itemType = lockAndFind(teacherId, courseId, studentId, lessonId, itemId);
		Input input = parseInput(body);
		refuseAutoChecked(itemType);
		Instant now = Instant.now(clock).truncatedTo(ChronoUnit.MILLIS);
		if (!verdicts.setVerdict(studentId, itemId, input.result(), now, input.submittedAt())) {
			throw new ApiException(HttpStatus.CONFLICT, "ANSWER_CHANGED");
		}
	}

	@Transactional
	public void clear(UUID teacherId, UUID courseId, UUID studentId, UUID lessonId, UUID itemId) {
		String itemType = lockAndFind(teacherId, courseId, studentId, lessonId, itemId);
		refuseAutoChecked(itemType);
		verdicts.clearVerdict(studentId, itemId);
	}

	/** Locks in the order of the submit and of the endings: teacher, course, assignment, then the answer row. */
	private String lockAndFind(UUID teacherId, UUID courseId, UUID studentId, UUID lessonId, UUID itemId) {
		users.findActiveByIdForUpdate(teacherId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
		if (!courses.lockCourse(courseId, teacherId) || !answers.lockAssignment(studentId, courseId)) {
			throw ApiException.notFound();
		}
		return verdicts.lockAnswer(courseId, studentId, lessonId, itemId).orElseThrow(ApiException::notFound);
	}

	private void refuseAutoChecked(String itemType) {
		ItemType<?> type = registry.find(itemType)
				.orElseThrow(() -> new IllegalStateException("Unknown item type in a stored answer"));
		if (type.autoChecked()) {
			throw new ApiException(HttpStatus.CONFLICT, "ANSWER_AUTO_CHECKED");
		}
	}

	private record Input(
			String result,
			Instant submittedAt) {
	}

	private Input parseInput(String body) {
		JsonNode node = answerService.parse(body);
		List<FieldErrorDetail> errors = new ArrayList<>();
		String result = null;
		JsonNode resultNode = property(node, "result");
		if (resultNode == null) {
			errors.add(new FieldErrorDetail("result", FieldErrorCodes.REQUIRED));
		}
		else if (resultNode.isString() && RESULTS.contains(resultNode.asString())) {
			result = resultNode.asString();
		}
		else {
			errors.add(new FieldErrorDetail("result", FieldErrorCodes.INVALID_FORMAT));
		}
		Instant submittedAt = null;
		JsonNode submittedAtNode = property(node, "submittedAt");
		if (submittedAtNode == null) {
			errors.add(new FieldErrorDetail("submittedAt", FieldErrorCodes.REQUIRED));
		}
		else {
			submittedAt = parseInstant(submittedAtNode);
			if (submittedAt == null) {
				errors.add(new FieldErrorDetail("submittedAt", FieldErrorCodes.INVALID_FORMAT));
			}
		}
		if (!errors.isEmpty()) {
			throw ApiException.fields(errors);
		}
		return new Input(result, submittedAt);
	}

	/** Null when the body is not an object, or the property is missing or null. */
	private static JsonNode property(JsonNode body, String name) {
		if (!body.isObject()) {
			return null;
		}
		JsonNode value = body.get(name);
		return value == null || value.isNull() ? null : value;
	}

	private static Instant parseInstant(JsonNode node) {
		if (!node.isString()) {
			return null;
		}
		try {
			OffsetDateTime parsed = OffsetDateTime.parse(node.asString(), SUBMITTED_AT_FORMAT);
			if (parsed.getYear() < 1 || parsed.getYear() > 9999) {
				return null;
			}
			return parsed.toInstant().truncatedTo(ChronoUnit.MILLIS);
		}
		catch (DateTimeException e) {
			return null;
		}
	}
}
