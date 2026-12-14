package com.teachdash.live.domain;

import java.util.Optional;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.teachdash.common.ApiException;
import com.teachdash.live.api.dto.LiveSessionResponse;
import com.teachdash.live.api.dto.StudentLiveSessionResponse;

// STUB: every method answers 501; pass 2 rewrites the class
@Service
public class LiveSessionService {

	public LiveSessionResponse start(UUID teacherId) {
		throw notImplemented();
	}

	public Optional<LiveSessionResponse> current(UUID teacherId) {
		throw notImplemented();
	}

	public LiveSessionResponse read(UUID teacherId, String id) {
		throw notImplemented();
	}

	public void end(UUID teacherId, String id) {
		throw notImplemented();
	}

	public Optional<StudentLiveSessionResponse> studentSession(UUID studentId) {
		throw notImplemented();
	}

	private static ApiException notImplemented() {
		return new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
