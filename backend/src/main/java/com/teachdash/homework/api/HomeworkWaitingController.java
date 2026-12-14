package com.teachdash.homework.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.homework.domain.HomeworkWaiting;
import com.teachdash.homework.domain.HomeworkWaitingService;

@RestController
class HomeworkWaitingController {

	private final HomeworkWaitingService waiting;

	HomeworkWaitingController(HomeworkWaitingService waiting) {
		this.waiting = waiting;
	}

	@GetMapping("/api/teacher/homework/waiting")
	ResponseEntity<HomeworkWaiting> waiting(Principal principal) {
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noStore())
				.body(waiting.waiting(UUID.fromString(principal.getName())));
	}
}
