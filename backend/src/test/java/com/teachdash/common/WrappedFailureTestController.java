package com.teachdash.common;

import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Test-only endpoint whose own exception handler fails, so the servlet wraps the failure in a ServletException. */
@RestController
class WrappedFailureTestController {

	static class FirstFailure extends RuntimeException {

		FirstFailure() {
			super("first failure at db-host-7");
		}
	}

	@GetMapping("/api/teacher/test-wrapped-failure")
	void fail() {
		throw new FirstFailure();
	}

	@ExceptionHandler(FirstFailure.class)
	void handle(FirstFailure e) {
		throw new IllegalStateException("handler failed at db-host-7", e);
	}
}
