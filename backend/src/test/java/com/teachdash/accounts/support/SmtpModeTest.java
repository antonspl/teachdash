package com.teachdash.accounts.support;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.lessThanOrEqualTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.test.context.TestPropertySource;

import com.teachdash.mail.domain.MailMessage;
import com.teachdash.mail.support.MailTest;

import io.restassured.response.Response;

/**
 * Base of the scenarios that run in `smtp` delivery mode (accounts R16, R17-S6): the real mail queue and worker with
 * the recording sender. Every test uses addresses of its own, as the throttle is in memory and shared.
 */
@TestPropertySource(properties = "teachdash.mail.delivery=smtp")
public abstract class SmtpModeTest extends MailTest {

	protected static final String SET_PASSWORD_PREFIX = APP_BASE_URL + "/set-password#token=";

	private static final Pattern LINK = Pattern.compile("\\S*/set-password#token=\\S+");
	private static final Pattern CYRILLIC = Pattern.compile("\\p{IsCyrillic}");

	protected Map<String, Object> teacherBody(String email, String nativeLanguage) {
		return Map.of("name", "Anna", "email", email, "timeZone", "UTC", "nativeLanguage", nativeLanguage);
	}

	protected UUID idOf(String email) {
		return jdbc.sql("select id from users where lower(email) = lower(:email)")
				.param("email", email)
				.query(UUID.class)
				.single();
	}

	protected long tokenCount(UUID userId) {
		return jdbc.sql("select count(*) from one_time_tokens where user_id = :id")
				.param("id", userId)
				.query(Long.class)
				.single();
	}

	protected boolean isActive(String email) {
		return jdbc.sql("select active from users where lower(email) = lower(:email)")
				.param("email", email)
				.query(Boolean.class)
				.single();
	}

	/** Five committed mails, so the sixth one to the address is refused. */
	protected void useUpTheThrottle(String email) {
		for (int i = 0; i < 5; i++) {
			enqueueHello(email);
		}
	}

	/** The link in a mail, or a marker that is no link when the text has none. */
	protected static String linkIn(MailMessage message) {
		return linkIn(message.body());
	}

	protected static String linkIn(String text) {
		Matcher matcher = LINK.matcher(text);
		return matcher.find() ? matcher.group() : "no-link";
	}

	/** The link of the n-th mail sent to the address, or a marker that is no link when there is no such mail. */
	protected String linkOfMail(String email, int index) {
		List<MailMessage> mails = sender.sentTo(email);
		return index < mails.size() ? linkIn(mails.get(index)) : "no-link";
	}

	protected static boolean hasCyrillic(String text) {
		return CYRILLIC.matcher(text).find();
	}

	protected Response setPassword(String link, String password) {
		return newClient().post("/api/password-links", Map.of("token", tokenFrom(link), "password", password));
	}

	/** The property names of the JSON object a response carries; empty when it has no JSON body. */
	protected static Set<String> propertiesOf(Response response) {
		String body = response.getBody().asString();
		if (body == null || body.isBlank() || response.getContentType() == null
				|| !response.getContentType().contains("json")) {
			return Set.of();
		}
		return response.jsonPath().getMap("$").keySet().stream().map(String::valueOf)
				.collect(java.util.stream.Collectors.toSet());
	}

	protected static void assertProperties(Response response, String... names) {
		assertEquals(Set.of(names), propertiesOf(response), response.getBody().asString());
	}

	protected static void assertMailThrottled(Response response) {
		response.then().statusCode(429).body("code", equalTo("RATE_LIMITED"));
		long retryAfter = Long.parseLong(response.header("Retry-After"));
		assertThat(retryAfter, greaterThanOrEqualTo(1L));
		assertThat(retryAfter, lessThanOrEqualTo(3600L));
	}
}
