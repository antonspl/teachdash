package com.teachdash.accounts.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.media.support.LogCapture;
import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** A trigger fails the first session update only, so the session save retries and succeeds. */
class FailedResponseWriteTest extends ApiTest {

	@AfterEach
	void dropTrigger() {
		jdbc.sql("drop trigger if exists fail_first_session_update on spring_session").update();
		jdbc.sql("drop function if exists fail_first_session_update()").update();
		jdbc.sql("drop table if exists fail_first_session_update_flag").update();
	}

	@Test
	@DisplayName("[accounts/R26-S2] A failed response write returns the coded error")
	void aFailedResponseWriteReturnsTheCodedError() {
		// given a logged-in admin, a teacher list over 16 KB, and a database that fails the first session save only
		for (int i = 0; i < 150; i++) {
			createUser("TEACHER", "T" + "x".repeat(199), "teacher" + i + "@example.com", null, true);
		}
		TestClient admin = loggedInAdmin();
		failFirstSessionUpdate();

		// when the admin requests the list
		Response response;
		String logged;
		try (LogCapture logs = new LogCapture()) {
			response = admin.get("/api/admin/teachers?size=100");
			logged = String.join("\n", logs.errorMessages("ApiExceptionHandler"));
		}

		// then the response is 500 with code INTERNAL_ERROR, no internal details and no detail property
		String body = response.asString();
		assertEquals(500, response.statusCode(), body);
		assertEquals("INTERNAL_ERROR", response.jsonPath().getString("code"), body);
		assertFalse(body.contains("detail"), body);
		assertFalse(body.contains("Exception"), body);
		assertFalse(body.contains("Failed to write"), body);
		// and an error is logged by the handler, without request text
		assertFalse(logged.isEmpty(), "no error logged by ApiExceptionHandler");
		assertFalse(logged.contains("teacher1@example.com"), logged);
	}

	private void failFirstSessionUpdate() {
		jdbc.sql("create table fail_first_session_update_flag (done boolean)").update();
		jdbc.sql("insert into fail_first_session_update_flag values (false)").update();
		jdbc.sql("""
				create function fail_first_session_update() returns trigger as $$
				begin
					if exists (select 1 from fail_first_session_update_flag where not done) then
						update fail_first_session_update_flag set done = true;
						raise exception 'first session update fails';
					end if;
					return new;
				end $$ language plpgsql
				""").update();
		jdbc.sql("""
				create trigger fail_first_session_update before update on spring_session
				for each row execute function fail_first_session_update()
				""").update();
	}
}
