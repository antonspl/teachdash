package com.teachdash.admincontent.api;

import java.util.List;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.admincontent.api.dto.AdminLessonResponse;
import com.teachdash.admincontent.domain.AdminContentService;
import com.teachdash.common.search.PagedResponse;
import com.teachdash.courses.api.dto.CourseResponse;
import com.teachdash.courses.domain.Course;
import com.teachdash.lessons.api.dto.LessonResponse;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

@RestController
class AdminContentController {

	private final AdminContentService content;

	AdminContentController(AdminContentService content) {
		this.content = content;
	}

	@GetMapping("/api/admin/teachers/{teacherId}/courses")
	PagedResponse<CourseResponse> courses(
			@PathVariable UUID teacherId,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
			@RequestParam(required = false) @Size(max = 200) String q) {
		PagedResponse<Course> result = content.courses(teacherId, q, page, size);
		return new PagedResponse<>(
				result.items().stream().map(CourseResponse::from).toList(),
				result.total());
	}

	@GetMapping("/api/admin/teachers/{teacherId}/courses/{courseId}")
	CourseResponse course(@PathVariable UUID teacherId, @PathVariable UUID courseId) {
		return CourseResponse.from(content.course(teacherId, courseId));
	}

	@GetMapping("/api/admin/teachers/{teacherId}/courses/{courseId}/lessons")
	List<LessonResponse> lessons(@PathVariable UUID teacherId, @PathVariable UUID courseId) {
		return content.lessons(teacherId, courseId).stream().map(LessonResponse::from).toList();
	}

	@GetMapping("/api/admin/teachers/{teacherId}/courses/{courseId}/lessons/{lessonId}")
	AdminLessonResponse lesson(
			@PathVariable UUID teacherId,
			@PathVariable UUID courseId,
			@PathVariable UUID lessonId) {
		return AdminLessonResponse.from(content.lesson(teacherId, courseId, lessonId));
	}
}
