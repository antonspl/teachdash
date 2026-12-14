package com.teachdash.live.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class LiveEventController {

	// STUB: pass 2 rewrites this into the teacher event stream
	@GetMapping("/api/teacher/live-sessions/{id}/events")
	ResponseEntity<Void> teacherStream() {
		return ResponseEntity.status(501).build();
	}

	// STUB: pass 2 rewrites this into the student event stream
	@GetMapping("/api/student/live-session/events")
	ResponseEntity<Void> studentStream() {
		return ResponseEntity.status(501).build();
	}
}
