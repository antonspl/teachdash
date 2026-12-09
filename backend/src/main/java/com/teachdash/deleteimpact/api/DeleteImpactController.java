package com.teachdash.deleteimpact.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.teachdash.deleteimpact.api.dto.DeleteImpactResponse;
import com.teachdash.deleteimpact.domain.DeleteImpactService;

@RestController
class DeleteImpactController {

	private final DeleteImpactService impact;

	DeleteImpactController(DeleteImpactService impact) {
		this.impact = impact;
	}

	@GetMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/delete-impact")
	DeleteImpactResponse lesson(@PathVariable UUID courseId, @PathVariable UUID lessonId, Principal principal) {
		return new DeleteImpactResponse(impact.forLesson(teacherId(principal), courseId, lessonId));
	}

	@GetMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/delete-impact")
	DeleteImpactResponse part(@PathVariable UUID courseId, @PathVariable UUID lessonId, @PathVariable UUID partId,
			Principal principal) {
		return new DeleteImpactResponse(impact.forPart(teacherId(principal), courseId, lessonId, partId));
	}

	@GetMapping("/api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/items/{itemId}/delete-impact")
	DeleteImpactResponse item(@PathVariable UUID courseId, @PathVariable UUID lessonId, @PathVariable UUID partId,
			@PathVariable UUID itemId, Principal principal) {
		return new DeleteImpactResponse(impact.forItem(teacherId(principal), courseId, lessonId, partId, itemId));
	}

	// STUB: returns 501; pass 2 replaces it with the real count (courses R7).
	@GetMapping("/api/teacher/courses/{courseId}/delete-impact")
	DeleteImpactResponse course(@PathVariable UUID courseId) {
		throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED);
	}

	private static UUID teacherId(Principal principal) {
		return UUID.fromString(principal.getName());
	}
}
