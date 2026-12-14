package com.teachdash.studentcontent.domain;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.teachdash.common.ApiException;
import com.teachdash.items.domain.ItemType;
import com.teachdash.items.domain.ItemTypeRegistry;
import com.teachdash.studentcontent.persistence.StudentContentRepository;
import com.teachdash.studentcontent.persistence.StudentContentRepository.LessonRow;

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

	public StudentLesson read(UUID studentId, UUID courseId, UUID lessonId) {
		return toStudentLesson(content.findOpenLesson(studentId, courseId, lessonId));
	}

	/** The lesson of the course in the student projection, whatever its student access; of the given teacher. */
	public StudentLesson readUnrestricted(UUID teacherId, UUID courseId, UUID lessonId) {
		return toStudentLesson(content.findLesson(teacherId, courseId, lessonId));
	}

	/** The student projection of the given items, by item id; no check of access, the caller owns it. */
	public Map<UUID, StudentItem> projectItems(Collection<UUID> itemIds) {
		Map<UUID, StudentItem> items = new HashMap<>();
		for (LessonRow row : content.findItems(itemIds)) {
			items.put(row.itemId(), project(row));
		}
		return items;
	}

	private StudentLesson toStudentLesson(List<LessonRow> rows) {
		if (rows.isEmpty()) {
			throw ApiException.notFound();
		}
		Map<UUID, List<StudentItem>> itemsByPart = new LinkedHashMap<>();
		Map<UUID, String> partTitles = new LinkedHashMap<>();
		for (LessonRow row : rows) {
			if (row.partId() == null) {
				continue;
			}
			partTitles.putIfAbsent(row.partId(), row.partTitle());
			List<StudentItem> items = itemsByPart.computeIfAbsent(row.partId(), id -> new ArrayList<>());
			if (row.itemId() != null) {
				items.add(project(row));
			}
		}
		List<StudentPart> parts = new ArrayList<>();
		itemsByPart.forEach((id, items) -> parts.add(new StudentPart(id, partTitles.get(id), List.copyOf(items))));
		LessonRow first = rows.get(0);
		return new StudentLesson(first.lessonId(), first.lessonTitle(), List.copyOf(parts));
	}

	private StudentItem project(LessonRow row) {
		try {
			return new StudentItem(row.itemId(), row.type(), row.itemTitle(), studentView(row));
		}
		catch (RuntimeException e) {
			throw new IllegalStateException("Corrupt item " + row.itemId() + " of type " + row.type());
		}
	}

	private <P> Object studentView(LessonRow row) {
		@SuppressWarnings("unchecked")
		ItemType<P> type = (ItemType<P>) registry.find(row.type()).orElseThrow();
		return type.studentView(mapper.readValue(row.payload(), type.payloadClass()));
	}
}
