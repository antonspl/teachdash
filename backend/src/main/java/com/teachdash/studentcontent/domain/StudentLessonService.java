package com.teachdash.studentcontent.domain;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.common.ApiException;
import com.teachdash.items.domain.ItemType;
import com.teachdash.items.domain.ItemTypeRegistry;
import com.teachdash.studentcontent.persistence.StudentContentRepository;
import com.teachdash.studentcontent.persistence.StudentContentRepository.OpenLesson;
import com.teachdash.studentcontent.persistence.StudentContentRepository.StoredItem;
import com.teachdash.studentcontent.persistence.StudentContentRepository.StoredPart;

import tools.jackson.databind.ObjectMapper;

@Service
public class StudentLessonService {

	public record StudentItem(
			UUID id,
			String type,
			String title,
			Object content) {
	}

	public record StudentPart(
			UUID id,
			String title,
			List<StudentItem> items) {
	}

	public record StudentLesson(
			UUID id,
			String title,
			List<StudentPart> parts) {
	}

	private final StudentContentRepository content;

	private final ItemTypeRegistry registry;

	private final ObjectMapper mapper;

	StudentLessonService(StudentContentRepository content, ItemTypeRegistry registry, ObjectMapper mapper) {
		this.content = content;
		this.registry = registry;
		this.mapper = mapper;
	}

	@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
	public StudentLesson read(UUID studentId, UUID courseId, UUID lessonId) {
		OpenLesson lesson = content.findOpenLesson(studentId, courseId, lessonId)
				.orElseThrow(ApiException::notFound);
		List<StoredPart> parts = content.findParts(lesson.id());
		Map<UUID, List<StudentItem>> itemsByPart = new LinkedHashMap<>();
		for (StoredItem item : content.findItems(lesson.id())) {
			itemsByPart.computeIfAbsent(item.partId(), id -> new ArrayList<>()).add(project(item));
		}
		List<StudentPart> studentParts = parts.stream()
				.map(part -> new StudentPart(part.id(), part.title(), itemsByPart.getOrDefault(part.id(), List.of())))
				.toList();
		return new StudentLesson(lesson.id(), lesson.title(), studentParts);
	}

	private StudentItem project(StoredItem item) {
		try {
			return new StudentItem(item.id(), item.type(), item.title(), studentView(item));
		}
		catch (RuntimeException e) {
			throw new IllegalStateException("Corrupt item " + item.id() + " of type " + item.type());
		}
	}

	private <P> Object studentView(StoredItem item) {
		@SuppressWarnings("unchecked")
		ItemType<P> type = (ItemType<P>) registry.find(item.type()).orElseThrow();
		return type.studentView(mapper.convertValue(item.payload(), type.payloadClass()));
	}
}
