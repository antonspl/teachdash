package com.teachdash.accounts.domain;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** R18-S20: only a loopback host counts as a local base URL. */
class LocalBaseUrlTest {

	@Test
	@DisplayName("[accounts/R18-S20] Only a loopback host counts as a local base URL")
	void onlyALoopbackHostCountsAsLocal() {
		// given the base URLs of a loopback host and the ones that only look like one
		List<String> local = List.of("http://localhost:5173", "http://LOCALHOST:8081", "http://127.0.0.1",
				"http://127.0.0.1:8080", "http://[::1]", "http://[::1]:5173", "https://localhost");
		List<String> notLocal = List.of("http://school.example", "http://localhost.evil.example",
				"http://LOCALHOST.example", "http://localhost.", "http://localhost@evil.example",
				"http://127.0.0.1.evil.example", "http://127.0.0.2", "http://[0:0:0:0:0:0:0:1]", "not a url", "", "  ");

		// when each is checked as the APP_BASE_URL of response mode, then the loopback hosts are local
		for (String url : local) {
			assertTrue(LocalBaseUrl.isLocal(url), url);
		}
		// and the others, a missing value included, are not
		for (String url : notLocal) {
			assertFalse(LocalBaseUrl.isLocal(url), url);
		}
		assertFalse(LocalBaseUrl.isLocal(null));
	}
}
