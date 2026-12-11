package com.teachdash.admincontent.api;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
class AdminContentController {

	// STUB: the four mappings return 501; pass 2 replaces them with the real admin reads (admin-content R1-R3).
	@GetMapping("/api/admin/teachers/{teacherId}/courses")
	void courses() {
		throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED);
	}

	// STUB: see above.
	@GetMapping("/api/admin/teachers/{teacherId}/courses/{courseId}")
	void course() {
		throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED);
	}

	// STUB: see above.
	@GetMapping("/api/admin/teachers/{teacherId}/courses/{courseId}/lessons")
	void lessons() {
		throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED);
	}

	// STUB: see above.
	@GetMapping("/api/admin/teachers/{teacherId}/courses/{courseId}/lessons/{lessonId}")
	void lesson() {
		throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED);
	}
}
