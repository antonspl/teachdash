package com.teachdash.sharelinks.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.courses.api.dto.CourseResponse;
import com.teachdash.lessons.api.dto.LessonResponse;
import com.teachdash.sharelinks.api.dto.ShareCopyCourseRequest;
import com.teachdash.sharelinks.api.dto.ShareCopyRequest;
import com.teachdash.sharelinks.domain.ShareCopyService;

import jakarta.validation.Valid;

/** POST keeps the token out of URLs and logs; the path is fixed for the exact-path rate limiter. */
@RestController
@RequestMapping("/api/teacher/share")
class ShareCopyController {

	private final ShareCopyService copies;

	ShareCopyController(ShareCopyService copies) {
		this.copies = copies;
	}

	@PostMapping("/copy")
	@ResponseStatus(HttpStatus.CREATED)
	LessonResponse copy(@Valid @RequestBody ShareCopyRequest request, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return LessonResponse.from(
				copies.copy(teacherId, request.token(), request.lessonId(), request.targetCourseId()));
	}

	@PostMapping("/copy-course")
	@ResponseStatus(HttpStatus.CREATED)
	CourseResponse copyCourse(@Valid @RequestBody ShareCopyCourseRequest request, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return CourseResponse.from(copies.copyCourse(teacherId, request.token(), request.title()));
	}
}
