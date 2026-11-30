package com.teachdash.studentcontent.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.studentcontent.api.dto.StudentItemResponse;
import com.teachdash.studentcontent.api.dto.StudentLessonResponse;
import com.teachdash.studentcontent.api.dto.StudentPartResponse;
import com.teachdash.studentcontent.domain.StudentLessonService;
import com.teachdash.studentcontent.domain.StudentLessonService.StudentLesson;

@RestController
class StudentLessonController {

	private final StudentLessonService lessons;

	StudentLessonController(StudentLessonService lessons) {
		this.lessons = lessons;
	}

	@GetMapping("/api/student/courses/{courseId}/lessons/{lessonId}")
	StudentLessonResponse read(@PathVariable UUID courseId, @PathVariable UUID lessonId, Principal principal) {
		UUID studentId = UUID.fromString(principal.getName());
		return toResponse(lessons.read(studentId, courseId, lessonId));
	}

	private static StudentLessonResponse toResponse(StudentLesson lesson) {
		return new StudentLessonResponse(
				lesson.id(),
				lesson.title(),
				lesson.parts().stream()
						.map(part -> new StudentPartResponse(
								part.id(),
								part.title(),
								part.items().stream()
										.map(item -> new StudentItemResponse(
												item.id(),
												item.type(),
												item.title(),
												item.content()))
										.toList()))
						.toList());
	}
}
