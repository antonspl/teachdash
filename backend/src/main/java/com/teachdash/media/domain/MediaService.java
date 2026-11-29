package com.teachdash.media.domain;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import com.teachdash.common.ApiException;

// STUB: pass 1 only; every method answers 501 until tasks 3.3 to 3.5.
@Service
public class MediaService {

	public void upload(UUID teacherId, MultipartFile file) {
		throw notImplemented();
	}

	public void limits(UUID teacherId) {
		throw notImplemented();
	}

	public void read(UUID teacherId, UUID id) {
		throw notImplemented();
	}

	private static ApiException notImplemented() {
		return new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
