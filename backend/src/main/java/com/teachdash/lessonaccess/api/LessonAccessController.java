package com.teachdash.lessonaccess.api;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.lessonaccess.api.dto.LessonAccessResponse;
import com.teachdash.lessonaccess.api.dto.LessonStudentAccessResponse;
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

	@PutMapping("/api/teacher/courses/{courseId}/students/{studentId}/lessons/access")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void openAllLessons(@PathVariable UUID courseId, @PathVariable UUID studentId, Principal principal) {
		access.openAllLessons(UUID.fromString(principal.getName()), courseId, studentId);
	}

	@DeleteMapping("/api/teacher/courses/{courseId}/students/{studentId}/lessons/access")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void closeAllLessons(@PathVariable UUID courseId, @PathVariable UUID studentId, Principal principal) {
		access.closeAllLessons(UUID.fromString(principal.getName()), courseId, studentId);
	}

	@PutMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/access")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void openLessonForAll(@PathVariable UUID courseId, @PathVariable UUID lessonId, Principal principal) {
		access.openLessonForAll(UUID.fromString(principal.getName()), courseId, lessonId);
	}

	@DeleteMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/access")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void closeLessonForAll(@PathVariable UUID courseId, @PathVariable UUID lessonId, Principal principal) {
		access.closeLessonForAll(UUID.fromString(principal.getName()), courseId, lessonId);
	}

	@GetMapping("/api/teacher/courses/{courseId}/students/{studentId}/lessons")
	List<LessonAccessResponse> list(@PathVariable UUID courseId, @PathVariable UUID studentId, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return access.list(teacherId, courseId, studentId).stream().map(LessonAccessResponse::from).toList();
	}

	@GetMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/students")
	ResponseEntity<List<LessonStudentAccessResponse>> listStudents(@PathVariable UUID courseId,
			@PathVariable UUID lessonId, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		List<LessonStudentAccessResponse> body = access.listStudents(teacherId, courseId, lessonId).stream()
				.map(LessonStudentAccessResponse::from)
				.toList();
		return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
	}
}
