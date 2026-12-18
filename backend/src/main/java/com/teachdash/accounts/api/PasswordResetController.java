package com.teachdash.accounts.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.accounts.api.dto.PasswordResetRequest;
import com.teachdash.accounts.domain.PasswordResetEmailLimiter;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/password-resets")
class PasswordResetController {

	private final PasswordResetEmailLimiter emailLimiter;

	PasswordResetController(PasswordResetEmailLimiter emailLimiter) {
		this.emailLimiter = emailLimiter;
	}

	// STUB: answers 202 without account work until slice 2 implements R18
	@PostMapping
	ResponseEntity<Void> requestReset(@Valid @RequestBody PasswordResetRequest request) {
		emailLimiter.acquire(request.email());
		return ResponseEntity.accepted().build();
	}
}
