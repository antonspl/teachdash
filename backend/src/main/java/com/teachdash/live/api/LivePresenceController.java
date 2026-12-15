package com.teachdash.live.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class LivePresenceController {

	// STUB: pass 2 rewrites this
	@GetMapping("/api/teacher/live-sessions/{id}/presence")
	ResponseEntity<Void> read() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}

	// STUB: pass 2 rewrites this
	@GetMapping("/api/student/live-session/presence")
	ResponseEntity<Void> readStudent() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}
}
