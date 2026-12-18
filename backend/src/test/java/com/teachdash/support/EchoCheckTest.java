package com.teachdash.support;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** The echo check ignores a sent value that sits inside a UUID of "instance" and still finds a real echo. */
class EchoCheckTest {

	private static final String UUID_WITH_ABC = "11abc111-2222-4333-8444-555566667777";

	@Test
	@DisplayName("[echo-check/helper] A sent value inside a UUID of instance passes")
	void aValueInsideAUuidOfInstancePasses() {
		String body = "{\"code\":\"VALIDATION_FAILED\",\"instance\":\"/api/x/" + UUID_WITH_ABC + "/y\"}";

		assertDoesNotThrow(() -> EchoCheck.assertAbsent(body, "abc", "1abc1", "5731", "444"));
		assertEquals("{\"code\":\"VALIDATION_FAILED\",\"instance\":\"/api/x/<uuid>/y\"}", EchoCheck.text(body));
	}

	@Test
	@DisplayName("[echo-check/helper] A sent value echoed outside a UUID fails, in instance, in the body and in a text with a UUID")
	void anEchoOutsideAUuidFails() {
		String inPath = "{\"instance\":\"/api/x/" + UUID_WITH_ABC + "/abc\"}";
		String inErrors = "{\"errors\":[{\"field\":\"abc\"}],\"instance\":\"/api/x/" + UUID_WITH_ABC + "\"}";
		String withUuidToo = "{\"detail\":\"abc\",\"instance\":\"/api/x/" + UUID_WITH_ABC + "\"}";

		assertThrows(AssertionError.class, () -> EchoCheck.assertAbsent(inPath, "abc"));
		assertThrows(AssertionError.class, () -> EchoCheck.assertAbsent(inErrors, "abc"));
		assertThrows(AssertionError.class, () -> EchoCheck.assertAbsent(withUuidToo, "abc"));
	}

	@Test
	@DisplayName("[echo-check/helper] Only the UUIDs of instance are replaced, a UUID in the rest of the body stays")
	void aUuidOutsideInstanceStays() {
		String body = "{\"id\":\"" + UUID_WITH_ABC + "\",\"instance\":\"/api/x/" + UUID_WITH_ABC + "\"}";

		assertThrows(AssertionError.class, () -> EchoCheck.assertAbsent(body, "11abc111"));
	}

	@Test
	@DisplayName("[echo-check/helper] A log text has every UUID replaced, a value outside one is still found")
	void aLogTextHasItsUuidsReplaced() {
		String log = "POST /api/x/" + UUID_WITH_ABC + "/y refused";

		assertDoesNotThrow(() -> EchoCheck.assertLogAbsent(log, "abc", "5731"));
		assertThrows(AssertionError.class, () -> EchoCheck.assertLogAbsent(log + " abc", "abc"));
	}
}
