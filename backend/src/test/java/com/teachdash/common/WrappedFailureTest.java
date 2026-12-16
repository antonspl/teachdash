package com.teachdash.common;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

class WrappedFailureTest extends ApiTest {

	@Test
	@DisplayName("[accounts/R26-S1] A wrapped failure returns the coded error")
	void aWrappedFailureReturnsTheCodedError() {
		// given an endpoint whose exception handler fails itself
		createTeacher("teacher@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("teacher@example.com");

		// when a client calls the endpoint
		Response response = teacher.get("/api/teacher/test-wrapped-failure");

		// then the response is 500 with code INTERNAL_ERROR and no internal details in the body
		String body = response.asString();
		assertEquals(500, response.statusCode(), body);
		assertEquals("INTERNAL_ERROR", response.jsonPath().getString("code"), body);
		assertFalse(body.contains("db-host-7"), body);
		assertFalse(body.contains("Exception"), body);
		assertFalse(body.contains("detail"), body);
		assertNotNull(response.header("X-Content-Type-Options"), body);
		assertNotNull(response.header("X-Frame-Options"), body);
		assertNotNull(response.header("Cache-Control"), body);
	}
}
