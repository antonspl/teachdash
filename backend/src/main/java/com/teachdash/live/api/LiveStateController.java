package com.teachdash.live.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.live.domain.LiveSessionService;
import com.teachdash.live.domain.LiveStateResponse;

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

	@GetMapping("/api/teacher/live-sessions/{id}/state")
	ResponseEntity<LiveStateResponse> read(@PathVariable String id, Principal principal) {
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noStore())
				.body(sessions.readState(UUID.fromString(principal.getName()), id));
	}

	@GetMapping("/api/student/live-session/state")
	ResponseEntity<LiveStateResponse> readStudent(Principal principal) {
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noStore())
				.body(sessions.readStudentState(UUID.fromString(principal.getName())));
	}
}
