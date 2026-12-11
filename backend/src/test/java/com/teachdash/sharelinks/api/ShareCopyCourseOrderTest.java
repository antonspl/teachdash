package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Duration;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.common.TokenGenerator;
import com.teachdash.sharelinks.support.ShareCopyCourseApiTest;
import com.teachdash.support.TestClient;

/** content-sharing R10: the order of the checks of a course copy. */
class ShareCopyCourseOrderTest extends ShareCopyCourseApiTest {

	@Test
	@DisplayName("[content-sharing/R10-S12] The checks run in the documented order")
	void theChecksRunInTheDocumentedOrder() {
		// given teacher A with a course link C to the course "Greetings course" (en, en) with the image file P of 300 bytes
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID greetings = createCourse(teacherA, "Greetings course", "en", "en");
		imageLesson(teacherA, greetings, "Greetings", 1, 300, Duration.ZERO);
		String linkC = insertCourseLink(teacherA, greetings);
		// and a course link C2 to a course with the image file M of 300 bytes whose stored bytes are missing
		UUID brokenCourse = createCourse(teacherA, "Broken course", "en", "en");
		ImageLesson broken = imageLesson(teacherA, brokenCourse, "Broken", 1, 300, Duration.ZERO);
		removeBytes(broken.file().storageKey());
		String linkC2 = insertCourseLink(teacherA, brokenCourse);
		// and teacher B with 20 courses including one titled "Taken" and a library of 4900 bytes (the quota is 5000)
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "Taken", "en", "en");
		for (int i = 1; i <= 19; i++) {
			createCourse(teacherB, "Course " + i, "en", "en");
		}
		image(teacherB, 4900, 41);
		TestClient clientB = loggedInAs("b@example.com");
		// and teacher E with 2 courses including one titled "Taken" and a library of 4900 bytes
		UUID teacherE = namedTeacher("Елена Белова", "e@example.com");
		createCourse(teacherE, "Taken", "en", "en");
		createCourse(teacherE, "Курс E", "ru", null);
		image(teacherE, 4900, 42);
		TestClient clientE = loggedInAs("e@example.com");
		String unknown = TokenGenerator.generate();
		CourseWritten before = courseWritten();

		// when teacher B copies with an unknown token and the title "Taken", with C and a blank title, and with C and the title "Taken"
		Response unknownLink = copyCourse(clientB, unknown, "Taken");
		Response blankTitle = copyCourse(clientB, linkC, "   ");
		Response limit = copyCourse(clientB, linkC, "Taken");
		// and teacher E copies with an unknown token and a blank title, with C and the title "Taken", with C and the title "Fresh", and with C2 and the title "Fresh"
		Response blankBeforeLink = copyCourse(clientE, unknown, "   ");
		Response taken = copyCourse(clientE, linkC, "Taken");
		Response overQuota = copyCourse(clientE, linkC, "Fresh");
		Response overQuotaBroken = copyCourse(clientE, linkC2, "Fresh");
		CourseWritten after = courseWritten();

		// then the responses are in order 404 NOT_FOUND (the link before the course limit)
		unknownLink.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
		// and 400 VALIDATION_FAILED (the title before the course limit)
		blankTitle.then().statusCode(400).body("code", equalTo("VALIDATION_FAILED"));
		// and 409 COURSE_LIMIT_REACHED (before the title)
		limit.then().statusCode(409).body("code", equalTo("COURSE_LIMIT_REACHED"));
		// and 400 VALIDATION_FAILED (the title before the link)
		blankBeforeLink.then().statusCode(400).body("code", equalTo("VALIDATION_FAILED"));
		// and 409 TITLE_TAKEN (before the quota)
		taken.then().statusCode(409).body("code", equalTo("TITLE_TAKEN"));
		// and 409 MEDIA_QUOTA_EXCEEDED and 409 MEDIA_QUOTA_EXCEEDED (the quota before the 404 for the missing bytes of M)
		overQuota.then().statusCode(409).body("code", equalTo("MEDIA_QUOTA_EXCEEDED"));
		overQuotaBroken.then().statusCode(409).body("code", equalTo("MEDIA_QUOTA_EXCEEDED"));
		// and teacher B has 20 courses, teacher E has 2 courses, and nothing else is written
		assertEquals(20, countCourses(teacherB));
		assertEquals(2, countCourses(teacherE));
		assertEquals(before, after);
	}
}
