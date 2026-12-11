package com.teachdash.sharelinks.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** STUB: returns 501 until the share copy is implemented (change share-copy-lesson, pass 2 rewrites it). */
@RestController
@RequestMapping("/api/teacher/share")
class ShareCopyController {

	@PostMapping("/copy")
	ResponseEntity<Void> copy() {
		// STUB
		return ResponseEntity.status(501).build();
	}
}
