package com.teachdash.support;

import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

import io.restassured.response.Response;

/**
 * Checks that an error body or a log does not echo a sent value. The "instance" of an error body is the request
 * path with random UUIDs, and a short sent value such as "abc" or "5731" can sit inside one of them, so the UUIDs
 * of "instance" are replaced with a fixed token before the whole body text is searched.
 */
public final class EchoCheck {

	/** Stands in for every UUID of the request path. */
	public static final String UUID_TOKEN = "<uuid>";

	private static final Pattern UUID = Pattern
			.compile("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}");

	private static final Pattern INSTANCE = Pattern.compile("(\"instance\"\\s*:\\s*\")([^\"]*)(\")");

	private EchoCheck() {
	}

	/** The whole body text, the UUIDs in "instance" replaced with a fixed token and the rest untouched. */
	public static String text(String body) {
		Matcher matcher = INSTANCE.matcher(body);
		return matcher.replaceAll(match -> Matcher.quoteReplacement(
				match.group(1) + withoutUuids(match.group(2)) + match.group(3)));
	}

	public static String text(Response response) {
		return text(response.asString());
	}

	/** The text with every UUID replaced with the fixed token, for a log that holds request paths. */
	public static String withoutUuids(String text) {
		return UUID.matcher(text).replaceAll(UUID_TOKEN);
	}

	/** The whole body, including "instance", holds none of the values. */
	public static void assertAbsent(Response response, String... values) {
		assertAbsent(response.asString(), values);
	}

	public static void assertAbsent(String body, String... values) {
		String text = text(body);
		for (String value : values) {
			assertFalse(text.contains(value), "The body holds " + value + ": " + text);
		}
	}

	/** The body holds no "rejectedValue" and none of the sent fragments. */
	public static void assertNoEcho(Response response, String... fragments) {
		assertAbsent(response, "rejectedValue");
		assertAbsent(response, fragments);
	}

	/** The log text, UUIDs replaced, holds none of the values. */
	public static void assertLogAbsent(String logText, String... values) {
		String text = withoutUuids(logText);
		for (String value : values) {
			assertFalse(text.contains(value), "The log holds " + value);
		}
	}
}
