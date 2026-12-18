package com.teachdash.accounts.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.accounts.api.dto.PasswordResetRequest;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/password-resets")
class PasswordResetController {

	// STUB: returns 501 until pass 2 implements R18
	@PostMapping
	ResponseEntity<Void> requestReset(@Valid @RequestBody PasswordResetRequest request) {
		return ResponseEntity.status(501).build();
	}
}
