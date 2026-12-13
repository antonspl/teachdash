package com.teachdash.homework.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.common.OptionalTitle;
import com.teachdash.common.validation.Normalize;
import com.teachdash.courses.persistence.CourseRepository;
import com.teachdash.homework.persistence.HomeworkRepository;
import com.teachdash.items.domain.CommentText;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class HomeworkService {

	private static final int MAX_ITEMS = 50;

	private static final Pattern DUE_DATE = Pattern.compile("[0-9]{4}-[0-9]{2}-[0-9]{2}");

	private static final Pattern UUID_FORM = Pattern
			.compile("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}");

	private final UserRepository users;

	private final CourseRepository courses;

	private final HomeworkRepository homework;

	private final HomeworkRules rules;

	private final OptionalTitle titles;

	private final ObjectMapper mapper;

	private final Clock clock;

	HomeworkService(
			UserRepository users,
			CourseRepository courses,
			HomeworkRepository homework,
			HomeworkRules rules,
			OptionalTitle titles,
			ObjectMapper mapper,
			Clock clock) {
		this.users = users;
		this.courses = courses;
		this.homework = homework;
		this.rules = rules;
		this.titles = titles;
		this.mapper = mapper;
		this.clock = clock;
	}

	/** Locks in the order of the answers submit: teacher, course, assignment. */
	@Transactional
	public HomeworkView create(UUID teacherId, UUID courseId, UUID studentId, String body) {
		users.findActiveByIdForUpdate(teacherId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
		if (!courses.lockCourse(courseId, teacherId) || !homework.lockAssignmentForUpdate(courseId, studentId)) {
			throw ApiException.notFound();
		}
		CreateInput input = parseCreate(body);
		rules.checkItems(courseId, studentId, input.itemIds());
		rules.checkHomeworkLimit(courseId, studentId);
		UUID id = UUID.randomUUID();
		Instant now = Instant.now(clock).truncatedTo(ChronoUnit.MILLIS);
		homework.insert(id, teacherId, courseId, studentId, input.title(), input.instruction(), input.dueDate(), now);
		for (int i = 0; i < input.itemIds().size(); i++) {
			homework.insertItem(id, input.itemIds().get(i), i + 1);
		}
		return homework.find(teacherId, courseId, studentId, id).orElseThrow();
	}

	@Transactional(readOnly = true)
	public List<HomeworkSummary> list(UUID teacherId, UUID courseId, UUID studentId) {
		if (!homework.assignmentExists(teacherId, courseId, studentId)) {
			throw ApiException.notFound();
		}
		return homework.list(courseId, studentId);
	}

	@Transactional(readOnly = true)
	public HomeworkView read(UUID teacherId, UUID courseId, UUID studentId, UUID homeworkId) {
		return homework.find(teacherId, courseId, studentId, homeworkId).orElseThrow(ApiException::notFound);
	}

	// STUB (pass 1), rewritten by the edit slice: answers 501.
	public void notImplemented() {
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}

	private record CreateInput(
			String title,
			String instruction,
			LocalDate dueDate,
			List<UUID> itemIds) {
	}

	private CreateInput parseCreate(String body) {
		JsonNode node = parse(body);
		List<FieldErrorDetail> errors = new ArrayList<>();
		String title = null;
		JsonNode titleNode = property(node, "title");
		if (titleNode != null) {
			if (!titleNode.isString()) {
				errors.add(new FieldErrorDetail("title", FieldErrorCodes.INVALID_TYPE));
			}
			else {
				title = Normalize.name(titleNode.asString());
				List<FieldErrorDetail> titleErrors = titles.errors(title);
				for (FieldErrorDetail error : titleErrors) {
					errors.add(new FieldErrorDetail("title", error.code()));
				}
			}
		}
		String instruction = null;
		JsonNode instructionNode = property(node, "instruction");
		if (instructionNode != null) {
			if (!instructionNode.isString()) {
				errors.add(new FieldErrorDetail("instruction", FieldErrorCodes.INVALID_TYPE));
			}
			else {
				instruction = instructionNode.asString();
				String code = CommentText.errorCode(instruction);
				if (code != null) {
					errors.add(new FieldErrorDetail("instruction", code));
				}
			}
		}
		LocalDate dueDate = null;
		JsonNode dueDateNode = property(node, "dueDate");
		if (dueDateNode != null) {
			if (!dueDateNode.isString()) {
				errors.add(new FieldErrorDetail("dueDate", FieldErrorCodes.INVALID_TYPE));
			}
			else {
				dueDate = parseDueDate(dueDateNode.asString());
				if (dueDate == null) {
					errors.add(new FieldErrorDetail("dueDate", FieldErrorCodes.INVALID_FORMAT));
				}
			}
		}
		List<UUID> itemIds = parseItemIds(property(node, "itemIds"), errors);
		if (!errors.isEmpty()) {
			throw ApiException.fields(errors);
		}
		return new CreateInput(title, instruction, dueDate, itemIds);
	}

	private static List<UUID> parseItemIds(JsonNode node, List<FieldErrorDetail> errors) {
		if (node == null) {
			errors.add(new FieldErrorDetail("itemIds", FieldErrorCodes.REQUIRED));
			return List.of();
		}
		if (!node.isArray()) {
			errors.add(new FieldErrorDetail("itemIds", FieldErrorCodes.INVALID_TYPE));
			return List.of();
		}
		if (node.isEmpty()) {
			errors.add(new FieldErrorDetail("itemIds", FieldErrorCodes.REQUIRED));
			return List.of();
		}
		if (node.size() > MAX_ITEMS) {
			errors.add(new FieldErrorDetail("itemIds", FieldErrorCodes.TOO_LONG));
		}
		List<UUID> ids = new ArrayList<>();
		Set<UUID> seen = new HashSet<>();
		for (int i = 0; i < node.size(); i++) {
			JsonNode entry = node.get(i);
			String field = "itemIds[" + i + "]";
			if (entry.isNull()) {
				errors.add(new FieldErrorDetail(field, FieldErrorCodes.REQUIRED));
			}
			else if (!entry.isString()) {
				errors.add(new FieldErrorDetail(field, FieldErrorCodes.INVALID_TYPE));
			}
			else if (!UUID_FORM.matcher(entry.asString()).matches()) {
				errors.add(new FieldErrorDetail(field, FieldErrorCodes.INVALID_FORMAT));
			}
			else {
				UUID id = UUID.fromString(entry.asString());
				if (seen.add(id)) {
					ids.add(id);
				}
				else {
					errors.add(new FieldErrorDetail(field, FieldErrorCodes.INVALID_FORMAT));
				}
			}
		}
		return ids;
	}

	private static LocalDate parseDueDate(String text) {
		if (!DUE_DATE.matcher(text).matches()) {
			return null;
		}
		try {
			return LocalDate.parse(text);
		}
		catch (DateTimeParseException e) {
			return null;
		}
	}

	private JsonNode parse(String body) {
		if (body.isBlank()) {
			return mapper.nullNode();
		}
		try {
			return mapper.readerFor(JsonNode.class)
					.with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
					.readTree(body);
		}
		catch (JacksonException e) {
			throw ApiException.malformed();
		}
	}

	/** Null when the body is not an object, or the property is missing or null. */
	private static JsonNode property(JsonNode body, String name) {
		if (!body.isObject()) {
			return null;
		}
		JsonNode value = body.get(name);
		return value == null || value.isNull() ? null : value;
	}
}
