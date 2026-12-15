package com.teachdash.live.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

// STUB: pass 2 replaces this with the real read of the drafts (live-lesson R14).
@RestController
class TeacherLiveDraftController {

	@GetMapping("/api/teacher/live-sessions/{id}/drafts")
	ResponseEntity<Void> read(@PathVariable String id) {
		return ResponseEntity.status(501).build();
	}
}
