package com.teachdash.lessons.api;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.lessons.api.dto.CopyLessonRequest;
import com.teachdash.lessons.api.dto.CreateLessonRequest;
import com.teachdash.lessons.api.dto.LessonListItemResponse;
import com.teachdash.lessons.api.dto.LessonResponse;
import com.teachdash.lessons.api.dto.MoveLessonRequest;
import com.teachdash.lessons.api.dto.RenameLessonRequest;
import com.teachdash.lessons.domain.LessonService;

import jakarta.validation.Valid;

@RestController
class LessonController {

	private final LessonService lessons;

	LessonController(LessonService lessons) {
		this.lessons = lessons;
	}

	@PostMapping("/api/teacher/courses/{courseId}/lessons")
	@ResponseStatus(HttpStatus.CREATED)
	LessonResponse create(
			@PathVariable UUID courseId,
			@Valid @RequestBody CreateLessonRequest request,
			Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return LessonResponse.from(lessons.create(teacherId, courseId, request.title()));
	}

	@PostMapping("/api/teacher/courses/{courseId}/lessons/copy")
	@ResponseStatus(HttpStatus.CREATED)
	LessonResponse copy(
			@PathVariable UUID courseId,
			@Valid @RequestBody CopyLessonRequest request,
			Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		UUID sourceLessonId = UUID.fromString(request.sourceLessonId());
		return LessonResponse.from(lessons.copyOwn(teacherId, courseId, sourceLessonId));
	}

	@GetMapping("/api/teacher/courses/{courseId}/lessons")
	List<LessonListItemResponse> list(@PathVariable UUID courseId, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return lessons.listWithCounts(teacherId, courseId).stream().map(LessonListItemResponse::from).toList();
	}

	@PatchMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}")
	LessonResponse rename(
			@PathVariable UUID courseId,
			@PathVariable UUID lessonId,
			@Valid @RequestBody RenameLessonRequest request,
			Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return LessonResponse.from(lessons.rename(teacherId, courseId, lessonId, request.title()));
	}

	@PatchMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/position")
	LessonResponse move(
			@PathVariable UUID courseId,
			@PathVariable UUID lessonId,
			@Valid @RequestBody MoveLessonRequest request,
			Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return LessonResponse.from(lessons.move(teacherId, courseId, lessonId, request.position()));
	}

	@DeleteMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void delete(@PathVariable UUID courseId, @PathVariable UUID lessonId, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		lessons.delete(teacherId, courseId, lessonId);
	}
}
