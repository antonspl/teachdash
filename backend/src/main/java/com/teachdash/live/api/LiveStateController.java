package com.teachdash.live.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.live.domain.LiveSessionService;

import tools.jackson.databind.JsonNode;

@RestController
class LiveStateController {

	private final LiveSessionService sessions;

	LiveStateController(LiveSessionService sessions) {
		this.sessions = sessions;
	}

	@PutMapping("/api/teacher/live-sessions/{id}/state")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void set(@PathVariable String id, @RequestBody(required = false) JsonNode body, Principal principal) {
		sessions.setState(UUID.fromString(principal.getName()), id, body);
	}

	// STUB: slice 3.3 replaces the two reads.
	@GetMapping("/api/teacher/live-sessions/{id}/state")
	ResponseEntity<Void> read(@PathVariable String id) {
		return ResponseEntity.status(501).build();
	}

	@GetMapping("/api/student/live-session/state")
	ResponseEntity<Void> readStudent() {
		return ResponseEntity.status(501).build();
	}
}
