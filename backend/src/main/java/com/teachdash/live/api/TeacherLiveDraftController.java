package com.teachdash.live.api;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.live.domain.LiveDraftResponse;
import com.teachdash.live.domain.LiveDraftService;

@RestController
class TeacherLiveDraftController {

	private final LiveDraftService drafts;

	TeacherLiveDraftController(LiveDraftService drafts) {
		this.drafts = drafts;
	}

	@GetMapping("/api/teacher/live-sessions/{id}/drafts")
	ResponseEntity<List<LiveDraftResponse>> read(
			@PathVariable String id,
			@RequestParam(required = false) String studentId,
			Principal principal) {
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noStore())
				.body(drafts.read(UUID.fromString(principal.getName()), id, studentId));
	}
}
