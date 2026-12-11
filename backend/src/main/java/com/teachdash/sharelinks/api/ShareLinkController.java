package com.teachdash.sharelinks.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.sharelinks.api.dto.ShareLinkResponse;
import com.teachdash.sharelinks.domain.ShareLinkService;
import com.teachdash.sharelinks.domain.ShareLinkService.ShareLinkView;

@RestController
class ShareLinkController {

	private final ShareLinkService service;

	ShareLinkController(ShareLinkService service) {
		this.service = service;
	}

	@GetMapping("/api/teacher/courses/{courseId}/share-link")
	ShareLinkResponse viewCourse(Principal principal, @PathVariable UUID courseId) {
		return toResponse(service.viewCourse(teacherId(principal), courseId));
	}

	@PostMapping("/api/teacher/courses/{courseId}/share-link")
	ShareLinkResponse createCourse(Principal principal, @PathVariable UUID courseId) {
		return toResponse(service.createCourse(teacherId(principal), courseId));
	}

	@DeleteMapping("/api/teacher/courses/{courseId}/share-link")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void disableCourse(Principal principal, @PathVariable UUID courseId) {
		service.disableCourse(teacherId(principal), courseId);
	}

	@GetMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/share-link")
	ShareLinkResponse viewLesson(Principal principal, @PathVariable UUID courseId, @PathVariable UUID lessonId) {
		return toResponse(service.viewLesson(teacherId(principal), courseId, lessonId));
	}

	@PostMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/share-link")
	ShareLinkResponse createLesson(Principal principal, @PathVariable UUID courseId, @PathVariable UUID lessonId) {
		return toResponse(service.createLesson(teacherId(principal), courseId, lessonId));
	}

	@DeleteMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/share-link")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void disableLesson(Principal principal, @PathVariable UUID courseId, @PathVariable UUID lessonId) {
		service.disableLesson(teacherId(principal), courseId, lessonId);
	}

	private static ShareLinkResponse toResponse(ShareLinkView view) {
		return new ShareLinkResponse(view.active(), view.createdAt(), view.link());
	}

	private static UUID teacherId(Principal principal) {
		return UUID.fromString(principal.getName());
	}
}
