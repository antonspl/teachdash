package com.teachdash.sharelinks.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.teachdash.accounts.domain.TeacherDeactivated;
import com.teachdash.sharelinks.domain.ShareTarget;
import com.teachdash.sharelinks.support.ShareLinksApiTest;
import com.teachdash.support.TestClient;

/** R3-S6 has its own class: the failing listener would break every deactivation in the other tests. */
class ShareLinkDeactivationFailureTest extends ShareLinksApiTest {

	/** Fails the deactivation after every plain listener ran, and records how many links the teacher had left then. */
	static class FailureAfterListeners {

		final AtomicInteger linksLeft = new AtomicInteger(-1);
		private final JdbcClient jdbc;

		FailureAfterListeners(JdbcClient jdbc) {
			this.jdbc = jdbc;
		}

		@TransactionalEventListener(phase = TransactionPhase.BEFORE_COMMIT)
		void fail(TeacherDeactivated event) {
			linksLeft.set(jdbc.sql("select count(*) from share_links where teacher_id = :teacher")
					.param("teacher", event.teacherId())
					.query(Integer.class)
					.single());
			throw new IllegalStateException("failure after the share-link listener");
		}
	}

	@TestConfiguration
	static class FailureConfig {

		@Bean
		FailureAfterListeners failureAfterListeners(JdbcClient jdbc) {
			return new FailureAfterListeners(jdbc);
		}
	}

	@Autowired
	private FailureAfterListeners failure;

	@Test
	@DisplayName("[content-sharing/R3-S6] A failed deactivation keeps the links")
	void aFailedDeactivationKeepsTheLinks() {
		// given teacher A with a course link C1 and a lesson link L1, and a failure in the deactivation after the links are deleted
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		String c1 = insertCourseLink(teacherA, course);
		String l1 = insertLessonLink(teacherA, lesson);
		TestClient admin = loggedInAdmin();

		// when the admin deactivates teacher A, and the lookup of C1 and L1 is run
		var deactivation = admin.post("/api/admin/teachers/" + teacherA + "/deactivate");
		var courseTarget = lookup(c1);
		var lessonTarget = lookup(l1);

		// then the deactivation response is 500
		deactivation.then().statusCode(500);
		// and the links were deleted when the failure came
		assertEquals(0, failure.linksLeft.get());
		// and both lookups still find their targets
		assertEquals(Optional.of(course), courseTarget.map(ShareTarget::courseId));
		assertEquals(Optional.of(lesson), lessonTarget.map(ShareTarget::lessonId));
		// and teacher A is still active
		assertTrue(jdbc.sql("select active from users where id = :id").param("id", teacherA)
				.query(Boolean.class).single());
	}
}
