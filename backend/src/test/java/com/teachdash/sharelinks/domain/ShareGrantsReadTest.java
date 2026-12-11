package com.teachdash.sharelinks.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class ShareGrantsReadTest {

	@Test
	void aStoredValueThatIsNotAListGivesNoGrants() {
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(ShareGrants.SESSION_ATTRIBUTE, "not-a-list");

		assertThat(ShareGrants.read(session)).isEmpty();
	}

	@Test
	void entriesThatAreNotStringsGiveNoGrantAndTheValidHashesStay() {
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(ShareGrants.SESSION_ATTRIBUTE, Arrays.asList("hash-a", 42, null, "hash-b"));

		assertThat(ShareGrants.read(session)).isEqualTo(List.of("hash-a", "hash-b"));
	}

	@Test
	void aMissingSessionGivesNoGrants() {
		assertThat(ShareGrants.read(null)).isEmpty();
	}
}
