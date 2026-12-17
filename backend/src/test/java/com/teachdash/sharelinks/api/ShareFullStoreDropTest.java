package com.teachdash.sharelinks.api;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.TestPropertySource;

import io.restassured.response.Response;

import com.teachdash.sharelinks.support.ShareCopyCourseApiTest;
import com.teachdash.support.TestClient;

/** content-sharing R6-S6. Own context: the IP store of the share Limiter holds two keys. */
@DirtiesContext
@TestPropertySource(properties = {
		"teachdash.rate-limit.share-preview.max=2",
		"teachdash.rate-limit.share-preview.window=10m",
		"teachdash.rate-limit.max-keys=2" })
class ShareFullStoreDropTest extends ShareCopyCourseApiTest {

	private static final String PREVIEW = "/api/teacher/share/preview";

	private static final String PREVIEW_LESSON = "/api/teacher/share/preview/lesson";

	private static Response preview(TestClient client, String token) {
		return client.post(PREVIEW, Map.of("token", token));
	}

	private static Response previewLesson(TestClient client, String token, Object lessonId) {
		return client.post(PREVIEW_LESSON, Map.of("token", token, "lessonId", lessonId.toString()));
	}

	private TestClient teacherFrom(String email, String ip) {
		return loggedInAs(email).withHeader("X-Forwarded-For", ip);
	}

	@Test
	@DisplayName("[content-sharing/R6-S6] A full key store drops a below-limit key for a new key, and the key at its limit stays blocked on every share path")
	void aFullKeyStoreDropsABelowLimitKeyAndTheKeyAtItsLimitStaysBlockedOnEveryPath() {
		// given max-keys of 2, a preview limit of 2 requests per 10 minutes, a valid course link of teacher A with a lesson
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		String token = insertCourseLink(teacherA, course);
		// and teacher B who has made two requests (a preview and a lesson preview) from IP 1
		UUID teacherB0 = namedTeacher("Борис Орлов", "b@example.com");
		UUID targetB = createCourse(teacherB0, "Мой английский", "en", "en");
		TestClient teacherB = teacherFrom("b@example.com", "203.0.113.71");
		preview(teacherB, token);
		previewLesson(teacherB, token, lesson);
		// and teacher C who has made one preview from IP 2
		namedTeacher("Вера Смирнова", "c@example.com");
		preview(teacherFrom("c@example.com", "198.51.100.71"), token);
		namedTeacher("Дмитрий Ким", "d@example.com");
		TestClient teacherD = teacherFrom("d@example.com", "192.0.2.71");

		// when teacher D requests the preview from IP 3
		Response fromTeacherD = preview(teacherD, token);
		// and teacher B requests the preview, the lesson preview, a lesson copy and a course copy from IP 1
		Response previewB = preview(teacherB, token);
		Response lessonPreviewB = previewLesson(teacherB, token, lesson);
		Response lessonCopyB = copyShared(teacherB, token, lesson, targetB);
		Response courseCopyB = copyCourse(teacherB, token, "Budget copy");

		// then teacher D's response is 200
		fromTeacherD.then().statusCode(200);
		// and teacher B's four responses are 429 with code RATE_LIMITED and a Retry-After header between 1 and 600
		assertRateLimitedWithRetryAfter(previewB);
		assertRateLimitedWithRetryAfter(lessonPreviewB);
		assertRateLimitedWithRetryAfter(lessonCopyB);
		assertRateLimitedWithRetryAfter(courseCopyB);
	}
}
