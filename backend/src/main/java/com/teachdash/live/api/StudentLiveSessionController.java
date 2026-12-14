package com.teachdash.live.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.live.api.dto.StudentLiveSessionResponse;
import com.teachdash.live.domain.LiveSessionService;

// STUB: the endpoint answers 501; pass 2 rewrites the class
@RestController
class StudentLiveSessionController {

	private final LiveSessionService sessions;

	StudentLiveSessionController(LiveSessionService sessions) {
		this.sessions = sessions;
	}

	@GetMapping("/api/student/live-session")
	ResponseEntity<StudentLiveSessionResponse> read(Principal principal) {
		return sessions.studentSession(UUID.fromString(principal.getName()))
				.map(session -> ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(session))
				.orElseGet(() -> ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build());
	}
}
