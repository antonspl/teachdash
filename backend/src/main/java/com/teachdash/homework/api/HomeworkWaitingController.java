package com.teachdash.homework.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class HomeworkWaitingController {

	// STUB: homework R9, pass 2 rewrites it
	@GetMapping("/api/teacher/homework/waiting")
	ResponseEntity<Void> waiting() {
		return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
	}
}
