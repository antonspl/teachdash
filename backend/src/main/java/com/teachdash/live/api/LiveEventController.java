package com.teachdash.live.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import com.teachdash.accounts.api.SessionRevocationFilter;
import com.teachdash.common.ApiException;
import com.teachdash.live.domain.LiveEventHub;
import com.teachdash.live.domain.LiveEventHub.StreamRequest;
import com.teachdash.live.domain.LiveSessionResponse;
import com.teachdash.live.domain.LiveSessionService;
import com.teachdash.live.domain.StudentLiveSessionResponse;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

@RestController
class LiveEventController {

	private final LiveSessionService sessions;

	private final LiveEventHub hub;

	LiveEventController(LiveSessionService sessions, LiveEventHub hub) {
		this.sessions = sessions;
		this.hub = hub;
	}

	@GetMapping("/api/teacher/live-sessions/{id}/events")
	ResponseEntity<SseEmitter> teacherStream(
			@PathVariable String id,
			Principal principal,
			HttpServletRequest request) {
		UUID teacherId = UUID.fromString(principal.getName());
		LiveSessionResponse session = sessions.read(teacherId, id);
		if (session.endedAt() != null) {
			throw ApiException.notFound();
		}
		return stream(new StreamRequest(teacherId, session.id(), session.lessonId(), false, null, 0), request);
	}

	@GetMapping("/api/student/live-session/events")
	ResponseEntity<SseEmitter> studentStream(Principal principal, HttpServletRequest request) {
		UUID studentId = UUID.fromString(principal.getName());
		StudentLiveSessionResponse session = sessions.studentSession(studentId)
				.orElseThrow(ApiException::notFound);
		return stream(new StreamRequest(studentId, session.id(), session.lessonId(), true, null, 0), request);
	}

	/** Reads the HTTP session on the request thread; the hub keeps only its id and version. */
	private ResponseEntity<SseEmitter> stream(StreamRequest checked, HttpServletRequest request) {
		HttpSession httpSession = request.getSession(false);
		StreamRequest withSession = new StreamRequest(
				checked.userId(),
				checked.sessionId(),
				checked.lessonId(),
				checked.student(),
				httpSession.getId(),
				SessionRevocationFilter.versionOf(httpSession));
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noStore())
				.body(hub.open(withSession));
	}
}
