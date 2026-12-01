package com.teachdash.answers.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.answers.persistence.AnswerRepository;
import com.teachdash.answers.persistence.AnswerRepository.AnswerableItem;
import com.teachdash.common.ApiException;
import com.teachdash.items.domain.AnswerContext;
import com.teachdash.items.domain.AnswerResult;
import com.teachdash.items.domain.AnswerValidation;
import com.teachdash.items.domain.ItemType;
import com.teachdash.items.domain.ItemTypeRegistry;
import com.teachdash.media.domain.AnswerMediaService;
import com.teachdash.media.domain.MediaLookup;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

@Service
public class AnswerService {

	public record Submitted(
			UUID itemId,
			String result,
			Instant submittedAt) {
	}

	private final AnswerRepository answers;

	private final ItemTypeRegistry registry;

	private final ObjectMapper mapper;

	private final Clock clock;

	private final AnswerMediaService answerMedia;

	private final MediaLookup mediaLookup;

	AnswerService(
			AnswerRepository answers,
			ItemTypeRegistry registry,
			ObjectMapper mapper,
			Clock clock,
			AnswerMediaService answerMedia,
			MediaLookup mediaLookup) {
		this.mediaLookup = mediaLookup;
		this.answerMedia = answerMedia;
		this.answers = answers;
		this.registry = registry;
		this.mapper = mapper;
		this.clock = clock;
	}

	@Transactional
	public Submitted submit(UUID studentId, UUID courseId, UUID lessonId, UUID itemId, String body) {
		if (!answers.lockOpenLesson(studentId, courseId, lessonId)) {
			throw ApiException.notFound();
		}
		AnswerableItem item = answers.findItemInLesson(lessonId, itemId).orElseThrow(ApiException::notFound);
		ItemType<?> type = registry.find(item.type()).filter(ItemType::answerable).orElseThrow(ApiException::notFound);
		return submit(studentId, courseId, item, type, parse(body));
	}

	private <P> Submitted submit(UUID studentId, UUID courseId, AnswerableItem item, ItemType<P> type, JsonNode body) {
		JsonNode storedPayload = mapper.readTree(item.payload());
		P payload = mapper.convertValue(storedPayload, type.payloadClass());
		AnswerContext context = new AnswerContext(studentId, courseId, item.id(), mediaLookup);
		List<UUID> requested = type.answerMediaIds(body);
		if (!requested.isEmpty()) {
			answerMedia.lockForLinking(studentId, requested);
		}
		AnswerValidation validation = type.validateAnswer(payload, body, context);
		if (!validation.errors().isEmpty()) {
			throw ApiException.fields(validation.errors());
		}
		AnswerResult result = type.check(payload, validation.value(), context);
		ObjectNode snapshot = mapper.createObjectNode();
		snapshot.put("type", item.type());
		snapshot.put("title", item.title());
		snapshot.set("payload", storedPayload);
		Instant submittedAt = Instant.now(clock).truncatedTo(ChronoUnit.MILLIS);
		answers.upsert(studentId, courseId, item, result.code(), validation.value().toString(),
				snapshot.toString(), submittedAt);
		List<UUID> linked = type.answerMediaIds(validation.value());
		if (!linked.isEmpty() || !requested.isEmpty()) {
			answerMedia.replaceLinks(studentId, item.id(), linked);
		}
		return new Submitted(item.id(), result.code(), submittedAt);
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
}
