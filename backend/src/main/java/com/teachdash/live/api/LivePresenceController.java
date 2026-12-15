package com.teachdash.live.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.live.domain.LivePresenceService;
import com.teachdash.live.domain.LiveTeacherPresence;
import com.teachdash.live.domain.LiveTeacherPresenceResponse;

@RestController
class LivePresenceController {

	private final LivePresenceService presence;

	LivePresenceController(LivePresenceService presence) {
		this.presence = presence;
	}

	@GetMapping("/api/teacher/live-sessions/{id}/presence")
	ResponseEntity<LiveTeacherPresenceResponse> read(@PathVariable String id, Principal principal) {
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noStore())
				.body(presence.read(UUID.fromString(principal.getName()), id));
	}

	@GetMapping("/api/student/live-session/presence")
	ResponseEntity<LiveTeacherPresence> readStudent(Principal principal) {
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noStore())
				.body(presence.readStudent(UUID.fromString(principal.getName())));
	}
}
