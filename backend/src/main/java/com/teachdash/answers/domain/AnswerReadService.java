package com.teachdash.answers.domain;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;

import org.springframework.stereotype.Service;

import com.teachdash.answers.persistence.AnswerReadRepository;
import com.teachdash.answers.persistence.AnswerReadRepository.AnswerRow;
import com.teachdash.common.ApiException;
import com.teachdash.items.domain.ItemType;
import com.teachdash.items.domain.ItemTypeRegistry;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Service
public class AnswerReadService {

	private final AnswerReadRepository answers;

	private final ItemTypeRegistry registry;

	private final ObjectMapper mapper;

	AnswerReadService(AnswerReadRepository answers, ItemTypeRegistry registry, ObjectMapper mapper) {
		this.answers = answers;
		this.registry = registry;
		this.mapper = mapper;
	}

	public List<StudentAnswer> readForStudent(UUID studentId, UUID courseId, UUID lessonId) {
		List<AnswerRow> rows = answers.findForStudent(studentId, courseId, lessonId);
		return project(rows, studentId, this::studentEntry);
	}

	public List<TeacherAnswer> readForTeacher(UUID teacherId, UUID courseId, UUID studentId, UUID lessonId) {
		List<AnswerRow> rows = answers.findForTeacher(teacherId, courseId, studentId, lessonId);
		return project(rows, studentId, this::teacherEntry);
	}

	/**
	 * Projects the answered rows. Any failure on a snapshot is rethrown with ids only, no cause and no type code:
	 * the stored values may be corrupt and must not reach the response or the log.
	 */
	private <T> List<T> project(List<AnswerRow> rows, UUID studentId, Function<AnswerRow, T> projection) {
		if (rows.isEmpty()) {
			throw ApiException.notFound();
		}
		return rows.stream()
				.filter(row -> row.itemId() != null)
				.map(row -> {
					try {
						return projection.apply(row);
					}
					catch (RuntimeException e) {
						throw new IllegalStateException(
								"Corrupt answer of item " + row.itemId() + " of student " + studentId);
					}
				})
				.toList();
	}

	private StudentAnswer studentEntry(AnswerRow row) {
		JsonNode payload = snapshot(row).get("payload");
		if (payload == null || payload.isNull()) {
			throw new IllegalStateException();
		}
		return new StudentAnswer(
				row.itemId(),
				row.result(),
				mapper.readTree(row.answer()),
				row.submittedAt(),
				row.itemChanged(),
				acceptedAnswers(row.itemType(), payload, mapper.readTree(row.answer())));
	}

	private <P> List<List<String>> acceptedAnswers(String typeCode, JsonNode payload, JsonNode answer) {
		@SuppressWarnings("unchecked")
		ItemType<P> type = (ItemType<P>) registry.find(typeCode).orElseThrow();
		return type.acceptedAnswers(mapper.convertValue(payload, type.payloadClass()), answer);
	}

	private TeacherAnswer teacherEntry(AnswerRow row) {
		JsonNode snapshot = snapshot(row);
		JsonNode type = snapshot.get("type");
		JsonNode title = snapshot.get("title");
		JsonNode payload = snapshot.get("payload");
		boolean valid = type != null && type.isString()
				&& title != null && (title.isString() || title.isNull())
				&& payload != null && payload.isObject();
		if (!valid) {
			throw new IllegalStateException();
		}
		return new TeacherAnswer(
				row.itemId(),
				row.result(),
				mapper.readTree(row.answer()),
				row.submittedAt(),
				row.itemChanged(),
				new TeacherAnswer.Item(type.asString(), title.isNull() ? null : title.asString(), payload));
	}

	private JsonNode snapshot(AnswerRow row) {
		return mapper.readTree(row.snapshot());
	}

	public record StudentAnswer(
			UUID itemId,
			String result,
			JsonNode answer,
			Instant submittedAt,
			boolean itemChanged,
			List<List<String>> acceptedAnswers) {
	}

	public record TeacherAnswer(
			UUID itemId,
			String result,
			JsonNode answer,
			Instant submittedAt,
			boolean itemChanged,
			Item item) {

		/** The item as it was when the answer was submitted. */
		public record Item(
				String type,
				String title,
				JsonNode payload) {
		}
	}
}
