package com.teachdash.admincontent.domain;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.accounts.domain.Role;
import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.search.PagedResponse;
import com.teachdash.courses.domain.Course;
import com.teachdash.courses.domain.CourseService;
import com.teachdash.items.domain.Item;
import com.teachdash.items.domain.ItemService;
import com.teachdash.lessons.domain.Lesson;
import com.teachdash.lessons.domain.LessonService;
import com.teachdash.parts.domain.Part;
import com.teachdash.parts.domain.PartService;

@Service
public class AdminContentService {

	public record PartWithItems(
			Part part,
			List<Item> items) {
	}

	public record LessonWithParts(
			Lesson lesson,
			List<PartWithItems> parts) {
	}

	private final UserRepository users;
	private final CourseService courses;
	private final LessonService lessons;
	private final PartService parts;
	private final ItemService items;

	AdminContentService(
			UserRepository users,
			CourseService courses,
			LessonService lessons,
			PartService parts,
			ItemService items) {
		this.users = users;
		this.courses = courses;
		this.lessons = lessons;
		this.parts = parts;
		this.items = items;
	}

	public PagedResponse<Course> courses(UUID teacherId, String q, int page, int size) {
		requireTeacher(teacherId);
		return courses.listPage(teacherId, q, page, size);
	}

	public Course course(UUID teacherId, UUID courseId) {
		requireTeacher(teacherId);
		return courses.get(teacherId, courseId);
	}

	public List<Lesson> lessons(UUID teacherId, UUID courseId) {
		requireTeacher(teacherId);
		return lessons.list(teacherId, courseId);
	}

	@Transactional(readOnly = true)
	public LessonWithParts lesson(UUID teacherId, UUID courseId, UUID lessonId) {
		requireTeacher(teacherId);
		Lesson lesson = lessons.list(teacherId, courseId).stream()
				.filter(l -> l.id().equals(lessonId))
				.findFirst()
				.orElseThrow(ApiException::notFound);
		List<PartWithItems> withItems = parts.list(teacherId, courseId, lessonId).stream()
				.map(part -> new PartWithItems(
						part,
						items.list(teacherId, courseId, lessonId, part.id())))
				.toList();
		return new LessonWithParts(lesson, withItems);
	}

	private void requireTeacher(UUID teacherId) {
		if (!users.existsByIdAndRole(teacherId, Role.TEACHER)) {
			throw ApiException.notFound();
		}
	}
}
