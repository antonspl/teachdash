package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.emptyString;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.api.dto.PasswordLinkCheckRequest;
import com.teachdash.media.support.LogCapture;
import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** R29. Links are inserted directly; the replacement and deactivation cases use the admin API as they are under test. */
class PasswordLinkCheckTest extends ApiTest {

	private static final String CHECK = "/api/password-links/check";
	private static final String UNKNOWN_TOKEN = "unknown-token-value-0123456789abcdefghijklmnopq";

	private Response check(TestClient client, String token) {
		return client.post(CHECK, Map.of("token", token));
	}

	private Response useLink(TestClient client, String token, String password) {
		return client.post("/api/password-links", Map.of("token", token, "password", password));
	}

	@Test
	@DisplayName("[accounts/R29-S1] A usable link gets 204 and stays usable")
	void aUsableLinkGets204AndStaysUsable() {
		// given an unused set-password link issued 1 day ago, and a client with a CSRF token and no session
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID annaId = createUser("TEACHER", "Anna", "anna@example.com", null, true);
		String token = createToken(annaId, "SET_PASSWORD", false, adminId);
		testClock().advance(Duration.ofDays(1));
		TestClient client = newClient();

		// when the client checks the link twice, and its holder then sets the password "new-password-1"
		var first = check(client, token);
		var second = check(client, token);
		var used = useLink(newClient(), token, "new-password-1");

		// then both checks are 204 with an empty body, the use is 200, and the account logs in with "new-password-1"
		first.then().statusCode(204).body(emptyString());
		second.then().statusCode(204).body(emptyString());
		used.then().statusCode(200);
		newClient().login("anna@example.com", "new-password-1").then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R29-S2] An unknown token gets 410")
	void anUnknownTokenGets410() {
		// given a client with a CSRF token and no session
		TestClient client = newClient();

		// when the client checks a token that was never issued
		var response = check(client, UNKNOWN_TOKEN);

		// then the response is 410 with code LINK_INVALID and a body without any link or account data
		response.then().statusCode(410).body("code", equalTo("LINK_INVALID")).body("status", equalTo(410));
		String body = response.getBody().asString();
		assertFalse(body.contains(UNKNOWN_TOKEN));
		assertFalse(body.contains("@"));
	}

	@Test
	@DisplayName("[accounts/R29-S3] Used, replaced and expired links get the same 410")
	void usedReplacedAndExpiredLinksGetTheSame410() {
		// given a link issued 8 days ago, a link that was used, and an older link replaced by a newer link of the same issuer
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID expiredUser = createUser("TEACHER", "Eva", "eva@example.com", null, true);
		String expired = createToken(expiredUser, "SET_PASSWORD", false, adminId);
		testClock().advance(Duration.ofDays(8));
		UUID usedUser = createTeacher("used@example.com", "first-password-1");
		String used = createToken(usedUser, "SET_PASSWORD", true, adminId);
		UUID replacedUser = createTeacher("replaced@example.com", "old-password-1");
		String older = createToken(replacedUser, "RESET_PASSWORD", false, adminId);
		TestClient admin = loggedInAs("admin@example.com");
		testClock().advance(Duration.ofSeconds(1));
		var issued = admin.post("/api/admin/users/" + replacedUser + "/reset-link");
		issued.then().statusCode(201);
		String newer = tokenFrom(issued.path("link"));
		TestClient client = newClient();

		// when the client checks each of the three, and the newer link of the replaced one
		var unknownAnswer = check(client, UNKNOWN_TOKEN);
		var usedAnswer = check(client, used);
		var replacedAnswer = check(client, older);
		var expiredAnswer = check(client, expired);
		var newerAnswer = check(client, newer);

		// then the first three responses are 410 with code LINK_INVALID and a body identical to the answer for an unknown token
		usedAnswer.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		replacedAnswer.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		expiredAnswer.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		String unknownBody = unknownAnswer.getBody().asString();
		assertEquals(unknownBody, usedAnswer.getBody().asString());
		assertEquals(unknownBody, replacedAnswer.getBody().asString());
		assertEquals(unknownBody, expiredAnswer.getBody().asString());
		// and the newer link gets 204
		newerAnswer.then().statusCode(204);
	}

	@Test
	@DisplayName("[accounts/R29-S4] A link of a deactivated account gets the same 410")
	void aLinkOfADeactivatedAccountGetsTheSame410() {
		// given an admin created a teacher and got a set-password link, and then deactivated the teacher
		TestClient admin = loggedInAdmin();
		var created = admin.post("/api/admin/teachers",
				Map.of("name", "Anna", "email", "anna@example.com", "timeZone", "UTC", "nativeLanguage", "en"));
		created.then().statusCode(201);
		String token = tokenFrom(created.path("setPasswordLink"));
		UUID teacherId = UUID.fromString(created.path("id"));
		admin.post("/api/admin/teachers/" + teacherId + "/deactivate").then()
				.statusCode(org.hamcrest.Matchers.lessThan(300));
		TestClient client = newClient();

		// when the client checks the link, and then uses it to set a password
		var unknownAnswer = check(client, UNKNOWN_TOKEN);
		var checked = check(client, token);
		var used = useLink(newClient(), token, "new-password-1");

		// then the check is 410 with code LINK_INVALID and a body identical to the answer for an unknown token
		checked.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		assertEquals(unknownAnswer.getBody().asString(), checked.getBody().asString());
		// and the use is 401 with code ACCOUNT_DEACTIVATED
		used.then().statusCode(401).body("code", equalTo("ACCOUNT_DEACTIVATED"));
	}

	@Test
	@DisplayName("[accounts/R29-S5] A blank or too long token is rejected")
	void aBlankOrTooLongTokenIsRejected() {
		// given a client with a CSRF token
		TestClient client = newClient();

		// when the client checks an empty token, a blank token and a token of 65 characters
		var empty = check(client, "");
		var blank = check(client, "   ");
		var tooLong = check(client, "a".repeat(65));

		// then every response is 400 with code VALIDATION_FAILED
		empty.then().statusCode(400).body("code", equalTo("VALIDATION_FAILED"));
		blank.then().statusCode(400).body("code", equalTo("VALIDATION_FAILED"));
		tooLong.then().statusCode(400).body("code", equalTo("VALIDATION_FAILED"));
	}

	@Test
	@DisplayName("[accounts/R29-S6] A request without a CSRF token is rejected")
	void aRequestWithoutACsrfTokenIsRejected() {
		// given an unused set-password link
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID annaId = createUser("TEACHER", "Anna", "anna@example.com", null, true);
		String token = createToken(annaId, "SET_PASSWORD", false, adminId);

		// when a client sends the check without the CSRF token, and then with it
		var without = check(newClient().withoutCsrfHeader(), token);
		var with = check(newClient(), token);

		// then the first response is 403 and the second is 204
		without.then().statusCode(403);
		with.then().statusCode(204);
	}

	@Test
	@DisplayName("[accounts/R29-S7] A caller with a session gets the same answer")
	void aCallerWithASessionGetsTheSameAnswer() {
		// given a logged-in teacher, an unused set-password link, and an expired link
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID expiredUser = createUser("TEACHER", "Eva", "eva@example.com", null, true);
		String expired = createToken(expiredUser, "SET_PASSWORD", false, adminId);
		testClock().advance(Duration.ofDays(8));
		UUID annaId = createUser("TEACHER", "Anna", "anna@example.com", null, true);
		String unused = createToken(annaId, "SET_PASSWORD", false, adminId);
		createTeacher("teacher@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("teacher@example.com");

		// when the teacher checks each link
		var unusedAnswer = check(teacher, unused);
		var expiredAnswer = check(teacher, expired);

		// then the unused link gets 204 and the expired link gets 410 with code LINK_INVALID
		unusedAnswer.then().statusCode(204);
		expiredAnswer.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
	}

	@Test
	@DisplayName("[accounts/R29-S8] The token is not logged")
	void theTokenIsNotLogged() {
		// given an unused set-password link
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID annaId = createUser("TEACHER", "Anna", "anna@example.com", null, true);
		String token = createToken(annaId, "SET_PASSWORD", false, adminId);

		try (LogCapture log = new LogCapture()) {
			// when a client checks the link and an unknown token
			var known = check(newClient(), token);
			var unknown = check(newClient(), UNKNOWN_TOKEN);

			// then the responses are 204 and 410, and neither token appears in the application log
			known.then().statusCode(204);
			unknown.then().statusCode(410);
			String logged = log.text();
			assertFalse(logged.contains(token));
			assertFalse(logged.contains(UNKNOWN_TOKEN));
		}
		// and neither appears in the toString of the request
		assertFalse(new PasswordLinkCheckRequest(token).toString().contains(token));
		assertFalse(new PasswordLinkCheckRequest(UNKNOWN_TOKEN).toString().contains(UNKNOWN_TOKEN));
	}
}
