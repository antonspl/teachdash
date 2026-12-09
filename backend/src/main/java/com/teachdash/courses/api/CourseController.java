package com.teachdash.courses.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.teachdash.common.search.PagedResponse;
import com.teachdash.courses.api.dto.CourseResponse;
import com.teachdash.courses.api.dto.CreateCourseRequest;
import com.teachdash.courses.api.dto.RenameCourseRequest;
import com.teachdash.courses.domain.Course;
import com.teachdash.courses.domain.CourseService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

@RestController
class CourseController {

	private final CourseService courses;

	CourseController(CourseService courses) {
		this.courses = courses;
	}

	@PostMapping("/api/teacher/courses")
	@ResponseStatus(HttpStatus.CREATED)
	CourseResponse create(@Valid @RequestBody CreateCourseRequest request, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return CourseResponse.from(courses.create(
				teacherId,
				request.title(),
				request.instructionLanguage(),
				request.targetLanguage()));
	}

	@GetMapping("/api/teacher/courses")
	PagedResponse<CourseResponse> list(
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
			@RequestParam(required = false) @Size(max = 200) String q,
			Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		PagedResponse<Course> result = courses.listPage(teacherId, q, page, size);
		return new PagedResponse<>(
				result.items().stream().map(CourseResponse::from).toList(),
				result.total());
	}

	@GetMapping("/api/teacher/courses/{id}")
	CourseResponse view(@PathVariable UUID id, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return CourseResponse.from(courses.get(teacherId, id));
	}

	@PatchMapping("/api/teacher/courses/{id}")
	CourseResponse rename(
			@PathVariable UUID id,
			@Valid @RequestBody RenameCourseRequest request,
			Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return CourseResponse.from(courses.rename(teacherId, id, request.title()));
	}

	// STUB: returns 501; pass 2 replaces it with the real delete (courses R6).
	@DeleteMapping("/api/teacher/courses/{id}")
	void delete(@PathVariable UUID id) {
		throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED);
	}
}
