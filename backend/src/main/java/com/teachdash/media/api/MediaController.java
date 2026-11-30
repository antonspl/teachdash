package com.teachdash.media.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.teachdash.media.domain.MediaFile;
import com.teachdash.media.domain.MediaService;

// STUB: limits and read answer 501 until tasks 3.4 and 3.5.
@RestController
class MediaController {

	private final MediaService media;

	MediaController(MediaService media) {
		this.media = media;
	}

	record UploadResponse(UUID id, String kind, String contentType, long sizeBytes) {
	}

	@PostMapping("/api/teacher/media")
	@ResponseStatus(HttpStatus.CREATED)
	UploadResponse upload(@RequestParam(value = "file", required = false) MultipartFile file, Principal principal) {
		MediaFile saved = media.upload(UUID.fromString(principal.getName()), file);
		return new UploadResponse(saved.id(), saved.kind(), saved.contentType(), saved.sizeBytes());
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
