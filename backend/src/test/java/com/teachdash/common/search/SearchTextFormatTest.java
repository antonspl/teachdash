package com.teachdash.common.search;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

class SearchTextFormatTest extends ApiTest {

	private static final String NUL = String.valueOf((char) 0);

	@Test
	@DisplayName("A NUL in the search text of the three lists is 400 INVALID_FORMAT on q without echo")
	void nulInTheSearchTextIsInvalidFormat() {
		TestClient admin = loggedInAdmin();
		createTeacher("teacher@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("teacher@example.com");

		for (var call : List.of(
				Map.entry(admin, "/api/admin/teachers"),
				Map.entry(teacher, "/api/teacher/students"),
				Map.entry(teacher, "/api/teacher/courses"))) {
			Response response = call.getKey().getWithQuery(call.getValue(), "q", "a" + NUL + "b");

			response.then().statusCode(400)
					.body("code", equalTo("VALIDATION_FAILED"))
					.body("errors", equalTo(List.of(Map.of("field", "q", "code", "INVALID_FORMAT"))));
			assertThat(response.asString(), not(containsString("rejectedValue")));
			assertThat(response.asString(), not(containsString("a\\u0000b")));
			assertThat(response.asString(), not(containsString(NUL)));
		}
	}
}
