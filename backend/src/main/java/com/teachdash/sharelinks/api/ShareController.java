package com.teachdash.sharelinks.api;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@RestController
class ShareController {

	// STUB: both mappings return 501; pass 2 replaces them with the real preview (content-sharing R4-R6).
	@PostMapping("/api/teacher/share/preview")
	void preview() {
		throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED);
	}

	// STUB: see above.
	@PostMapping("/api/teacher/share/preview/lesson")
	void previewLesson() {
		throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED);
	}
}
