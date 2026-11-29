package com.teachdash.media.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.teachdash.media.domain.MediaService;

// STUB: pass 1 only; the three endpoints answer 501 until tasks 3.3 to 3.5.
@RestController
class MediaController {

	private final MediaService media;

	MediaController(MediaService media) {
		this.media = media;
	}

	@PostMapping("/api/teacher/media")
	void upload(@RequestParam(value = "file", required = false) MultipartFile file, Principal principal) {
		media.upload(UUID.fromString(principal.getName()), file);
	}

	@GetMapping("/api/teacher/media/limits")
	void limits(Principal principal) {
		media.limits(UUID.fromString(principal.getName()));
	}

	@GetMapping("/api/media/{id}")
	void read(@PathVariable UUID id, Principal principal) {
		media.read(UUID.fromString(principal.getName()), id);
	}
}
