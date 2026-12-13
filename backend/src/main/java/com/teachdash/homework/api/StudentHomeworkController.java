package com.teachdash.homework.api;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

// STUB: the three endpoints answer 501; pass 2 rewrites them.
@RestController
class StudentHomeworkController {

	@GetMapping("/api/student/homework")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void list() {
	}

	@GetMapping("/api/student/homework/{homeworkId}")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void read(@PathVariable String homeworkId) {
	}

	@PostMapping("/api/student/homework/{homeworkId}/send")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void send(@PathVariable String homeworkId) {
	}
}
