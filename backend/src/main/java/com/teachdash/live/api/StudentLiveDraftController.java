package com.teachdash.live.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RestController;

// STUB: pass 2 replaces this with the real draft send (live-lesson R13).
@RestController
class StudentLiveDraftController {

	@PutMapping("/api/student/live-session/drafts/{itemId}")
	ResponseEntity<Void> send(@PathVariable String itemId) {
		return ResponseEntity.status(501).build();
	}
}
