package com.teachdash.deleteimpact.api;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

// STUB: returns 501; pass 2 replaces it with the real endpoints (content-delete-impact R1, R2).
@RestController
class DeleteImpactController {

	@GetMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/delete-impact")
	void lesson(@PathVariable UUID courseId, @PathVariable UUID lessonId) {
		throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED);
	}

	@GetMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/delete-impact")
	void part(@PathVariable UUID courseId, @PathVariable UUID lessonId, @PathVariable UUID partId) {
		throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED);
	}

	@GetMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/items/{itemId}/delete-impact")
	void item(@PathVariable UUID courseId, @PathVariable UUID lessonId, @PathVariable UUID partId,
			@PathVariable UUID itemId) {
		throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED);
	}
}
