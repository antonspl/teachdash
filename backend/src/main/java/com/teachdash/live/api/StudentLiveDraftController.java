package com.teachdash.live.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.answers.api.AnswerRequestBody;
import com.teachdash.live.domain.LiveDraftService;
import com.teachdash.live.domain.LiveSessionProperties;

import jakarta.servlet.http.HttpServletRequest;

@RestController
class StudentLiveDraftController {

	private final LiveDraftService drafts;

	private final LiveSessionProperties properties;

	StudentLiveDraftController(LiveDraftService drafts, LiveSessionProperties properties) {
		this.drafts = drafts;
		this.properties = properties;
	}

	@PutMapping("/api/student/live-session/drafts/{itemId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void send(@PathVariable String itemId, HttpServletRequest request, Principal principal) {
		String body = AnswerRequestBody.read(request, properties.maxDraftBytes());
		drafts.send(UUID.fromString(principal.getName()), itemId, body);
	}
}
