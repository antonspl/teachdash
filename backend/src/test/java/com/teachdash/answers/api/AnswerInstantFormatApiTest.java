package com.teachdash.answers.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.answers.support.AnswerReviewApiTest;
import com.teachdash.support.TestClient;

/** An API instant has exactly three fraction digits: a whole second keeps ".000", extra digits are cut, not rounded. */
class AnswerInstantFormatApiTest extends AnswerReviewApiTest {

	@Test
	@DisplayName("An instant at .000 ms, one with milliseconds and one with microseconds are written with three fraction digits")
	void anInstantIsWrittenWithExactlyThreeFractionDigits() {
		// given a voice answer read by its student
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna Smith", "anna@example.com");
		UUID hello = createItem(teacher, open.part(), "voice-recording", VOICE_NO_TEXT, 1, "Say hello");
		TestClient student = loggedInAs("anna@example.com");
		submitVoice(student, teacher, open.student(), open.course(), open.lesson(), hello);

		// when the comment time is a whole second, then one with milliseconds, then one with microseconds
		// then the read gives ".000", the milliseconds as they are, and the microseconds truncated
		assertCommentedAt(student, open, hello, Instant.parse("2031-04-05T06:07:08Z"), "2031-04-05T06:07:08.000Z");
		assertCommentedAt(student, open, hello, Instant.parse("2031-04-05T06:07:08.120Z"),
				"2031-04-05T06:07:08.120Z");
		assertCommentedAt(student, open, hello, Instant.parse("2031-04-05T06:07:08.123987Z"),
				"2031-04-05T06:07:08.123Z");
	}

	private void assertCommentedAt(TestClient student, VoiceOpen open, UUID item, Instant stored, String expected) {
		setComment(open.student(), item, "Good", stored);
		var entry = okEntries(studentReads(student, open.course(), open.lesson()), 1).get(0);
		assertEquals(expected, entry.get("commentedAt").asString());
	}
}
