package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

class PasswordCodePointsTest extends ApiTest {

	private static final String FOUR_EMOJI = "😀".repeat(4);
	private static final String SEVEN_EMOJI = "😀".repeat(7);
	private static final String EIGHT_CYRILLIC = "парольаб";

	private static Map<String, String> tooShort() {
		return Map.of("field", "password", "code", "TOO_SHORT");
	}

	@Test
	@DisplayName("[accounts/R28-S1] Four emoji are too short")
	void fourEmojiAreTooShort() {
		// given an unused set-password link
		UUID adminId = createAdmin("admin@example.com", "admin-password-1");
		UUID annaId = createUser("TEACHER", "Anna", "anna@example.com", null, true);
		String token = createToken(annaId, "SET_PASSWORD", false, adminId);

		// when its holder sets a password of 4 emoji
		Response response = newClient().post("/api/password-links", Map.of("token", token, "password", FOUR_EMOJI));

		// then the response is 400 VALIDATION_FAILED with TOO_SHORT for the password
		response.then().statusCode(400)
				.body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(tooShort())));
		// and the link can still be used with a valid password
		newClient().post("/api/password-links", Map.of("token", token, "password", "12345678"))
				.then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R28-S2] Seven code points of multi-byte characters are too short")
	void sevenCodePointsOfMultiByteCharactersAreTooShort() {
		// given a logged-in teacher with the password "old-password-1"
		createTeacher("teacher@example.com", "old-password-1");
		TestClient teacher = loggedInAs("teacher@example.com");

		// when the teacher changes the password to 7 emoji
		Response response = teacher.post("/api/me/password",
				Map.of("currentPassword", "old-password-1", "newPassword", SEVEN_EMOJI));

		// then the response is 400 VALIDATION_FAILED with TOO_SHORT for the new password
		response.then().statusCode(400)
				.body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(Map.of("field", "newPassword", "code", "TOO_SHORT"))));
		// and the old password still works
		newClient().login("teacher@example.com", "old-password-1").then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R28-S3] Eight code points of multi-byte characters are accepted")
	void eightCodePointsOfMultiByteCharactersAreAccepted() {
		// given a logged-in teacher with the password "old-password-1"
		createTeacher("teacher@example.com", "old-password-1");
		TestClient teacher = loggedInAs("teacher@example.com");

		// when the teacher changes the password to 8 Cyrillic letters
		Response response = teacher.post("/api/me/password",
				Map.of("currentPassword", "old-password-1", "newPassword", EIGHT_CYRILLIC));

		// then the response is 2xx (the endpoint answers 204) and the teacher logs in with the new password
		response.then().statusCode(204);
		newClient().login("teacher@example.com", EIGHT_CYRILLIC).then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R28-S4] A short emoji password on a join link is refused")
	void aShortEmojiPasswordOnAJoinLinkIsRefused() {
		// given a valid student join link
		UUID teacherId = createTeacher("teacher@example.com", "teacher-pass-1");
		String token = createJoinLink(teacherId);
		long usersBefore = countRows("users");

		// when a visitor joins with a password of 4 emoji
		Response response = newClient().post("/api/join-links/join", Map.of(
				"token", token,
				"name", "Nina",
				"email", "nina@example.com",
				"timeZone", "UTC",
				"nativeLanguage", "en",
				"password", FOUR_EMOJI));

		// then the response is 400 VALIDATION_FAILED with TOO_SHORT for the password
		response.then().statusCode(400)
				.body("code", equalTo("VALIDATION_FAILED"))
				.body("errors", equalTo(List.of(tooShort())));
		// and no account is created
		assertEquals(usersBefore, countRows("users"));
	}
}
