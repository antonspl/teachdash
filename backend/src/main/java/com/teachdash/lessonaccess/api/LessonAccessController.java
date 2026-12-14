package com.teachdash.lessonaccess.api;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.lessonaccess.api.dto.LessonAccessResponse;
import com.teachdash.lessonaccess.domain.LessonAccessService;

@RestController
class LessonAccessController {

	private final LessonAccessService access;

	LessonAccessController(LessonAccessService access) {
		this.access = access;
	}

	@PutMapping("/api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/access")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void open(@PathVariable UUID courseId, @PathVariable UUID studentId, @PathVariable UUID lessonId,
			Principal principal) {
		access.open(UUID.fromString(principal.getName()), courseId, studentId, lessonId);
	}

	@DeleteMapping("/api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/access")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void close(@PathVariable UUID courseId, @PathVariable UUID studentId, @PathVariable UUID lessonId,
			Principal principal) {
		access.close(UUID.fromString(principal.getName()), courseId, studentId, lessonId);
	}

	@GetMapping("/api/teacher/courses/{courseId}/students/{studentId}/lessons")
	List<LessonAccessResponse> list(@PathVariable UUID courseId, @PathVariable UUID studentId, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return access.list(teacherId, courseId, studentId).stream().map(LessonAccessResponse::from).toList();
	}

	// STUB (lesson-access-by-lesson, temporary): pass 2 returns the students with the lesson's access.
	@GetMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/students")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void listStudents(@PathVariable UUID courseId, @PathVariable UUID lessonId, Principal principal) {
	}
}
