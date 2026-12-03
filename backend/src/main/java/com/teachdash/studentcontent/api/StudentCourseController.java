package com.teachdash.studentcontent.api;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.studentcontent.api.dto.StudentCourseResponse;
import com.teachdash.studentcontent.api.dto.StudentLessonListItemResponse;
import com.teachdash.studentcontent.domain.StudentCourseService;

@RestController
class StudentCourseController {

	private final StudentCourseService courses;

	StudentCourseController(StudentCourseService courses) {
		this.courses = courses;
	}

	@GetMapping("/api/student/courses")
	List<StudentCourseResponse> courses(Principal principal) {
		UUID studentId = UUID.fromString(principal.getName());
		return courses.listCourses(studentId).stream()
				.map(course -> new StudentCourseResponse(
						course.id(),
						course.title(),
						course.instructionLanguage(),
						course.targetLanguage()))
				.toList();
	}

	@GetMapping("/api/student/courses/{courseId}/lessons")
	List<StudentLessonListItemResponse> lessons(@PathVariable UUID courseId, Principal principal) {
		UUID studentId = UUID.fromString(principal.getName());
		return courses.listLessons(studentId, courseId).stream()
				.map(lesson -> new StudentLessonListItemResponse(lesson.id(), lesson.title(), lesson.open()))
				.toList();
	}
}
