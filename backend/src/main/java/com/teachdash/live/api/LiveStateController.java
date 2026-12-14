package com.teachdash.live.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RestController;

// STUB: pass 2 replaces these with the real state endpoints.
@RestController
class LiveStateController {

	@PutMapping("/api/teacher/live-sessions/{id}/state")
	ResponseEntity<Void> set(@PathVariable String id) {
		return ResponseEntity.status(501).build();
	}

	@GetMapping("/api/teacher/live-sessions/{id}/state")
	ResponseEntity<Void> read(@PathVariable String id) {
		return ResponseEntity.status(501).build();
	}

	@GetMapping("/api/student/live-session/state")
	ResponseEntity<Void> readStudent() {
		return ResponseEntity.status(501).build();
	}
}
