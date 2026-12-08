package com.teachdash.common.search;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;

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
					.body("code", equalTo("INVALID_FORMAT"))
					.body("errors", hasSize(1))
					.body("errors[0].field", equalTo("q"))
					.body("errors[0].code", equalTo("INVALID_FORMAT"));
			assertEquals(false, response.asString().contains(NUL));
		}
	}
}
