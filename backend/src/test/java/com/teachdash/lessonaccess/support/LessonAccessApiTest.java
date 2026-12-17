package com.teachdash.lessonaccess.support;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import io.restassured.response.Response;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

/**
 * Base of the lesson-access tests. Courses, lessons, assignments and access rows are created directly,
 * so setup never depends on the endpoints under test.
 */
public abstract class LessonAccessApiTest extends ApiTest {

	/** A lesson_access row as stored, read by direct SQL. */
	public record AccessRow(
			UUID courseId,
			UUID studentId,
			UUID lessonId,
			Instant openedAt) {
	}

	protected static String accessPath(Object courseId, Object studentId, Object lessonId) {
		return "/api/teacher/courses/" + courseId + "/students/" + studentId + "/lessons/" + lessonId + "/access";
	}

	protected static String lessonsPath(Object courseId, Object studentId) {
		return "/api/teacher/courses/" + courseId + "/students/" + studentId + "/lessons";
	}

	protected static String studentsPath(Object courseId, Object lessonId) {
		return "/api/teacher/courses/" + courseId + "/lessons/" + lessonId + "/students";
	}

	protected static Response listStudents(TestClient client, Object courseId, Object lessonId) {
		return client.get(studentsPath(courseId, lessonId));
	}

	/** Calls the open endpoint; a client built with withoutCsrfHeader() sends no CSRF token. */
	protected static Response open(TestClient client, Object courseId, Object studentId, Object lessonId) {
		return client.put(accessPath(courseId, studentId, lessonId));
	}

	protected static Response close(TestClient client, Object courseId, Object studentId, Object lessonId) {
		return client.delete(accessPath(courseId, studentId, lessonId));
	}

	protected static Response list(TestClient client, Object courseId, Object studentId) {
		return client.get(lessonsPath(courseId, studentId));
	}

	protected static String studentLessonsAccessPath(Object courseId, Object studentId) {
		return lessonsPath(courseId, studentId) + "/access";
	}

	protected static String lessonAccessPath(Object courseId, Object lessonId) {
		return "/api/teacher/courses/" + courseId + "/lessons/" + lessonId + "/access";
	}

	/** Opens every lesson of the course for the student. */
	protected static Response openAllLessons(TestClient client, Object courseId, Object studentId) {
		return client.put(studentLessonsAccessPath(courseId, studentId));
	}

	/** Closes every lesson of the course for the student. */
	protected static Response closeAllLessons(TestClient client, Object courseId, Object studentId) {
		return client.delete(studentLessonsAccessPath(courseId, studentId));
	}

	/** Opens the lesson for every student assigned to the course. */
	protected static Response openLessonForAll(TestClient client, Object courseId, Object lessonId) {
		return client.put(lessonAccessPath(courseId, lessonId));
	}

	/** Closes the lesson for every student assigned to the course. */
	protected static Response closeLessonForAll(TestClient client, Object courseId, Object lessonId) {
		return client.delete(lessonAccessPath(courseId, lessonId));
	}

	protected static void assertNotFound(Response response) {
		response.then().statusCode(404)
				.body("code", equalTo("NOT_FOUND"))
				.body("$", not(hasKey("errors")));
	}

	/** A student account that belongs to the teacher (a teacher_students row). */
	protected UUID teacherStudent(UUID teacherId, String name, String email) {
		UUID id = createUser("STUDENT", name, email, "student-pass-1", true);
		assignStudent(teacherId, id);
		return id;
	}

	/** Inserts an access row directly; the student must be assigned to the course and the lesson be in it. */
	protected void createAccess(UUID courseId, UUID studentId, UUID lessonId, Instant openedAt) {
		jdbc.sql("""
				insert into lesson_access (course_id, student_id, lesson_id, opened_at)
				values (:course, :student, :lesson, :opened)
				""")
				.param("course", courseId)
				.param("student", studentId)
				.param("lesson", lessonId)
				.param("opened", Timestamp.from(openedAt))
				.update();
	}

	protected void createAccess(UUID courseId, UUID studentId, UUID lessonId) {
		createAccess(courseId, studentId, lessonId, Instant.now(clock));
	}

	protected List<AccessRow> readAccess() {
		return jdbc.sql("""
				select course_id, student_id, lesson_id, opened_at
				from lesson_access order by opened_at, course_id, student_id, lesson_id
				""")
				.query((rs, i) -> new AccessRow(
						rs.getObject("course_id", UUID.class),
						rs.getObject("student_id", UUID.class),
						rs.getObject("lesson_id", UUID.class),
						rs.getTimestamp("opened_at").toInstant()))
				.list();
	}

	/** The stored accesses as "course|student|lesson" strings, for comparing sets. */
	protected Set<String> accessKeys() {
		return Set.copyOf(readAccess().stream()
				.map(r -> r.courseId() + "|" + r.studentId() + "|" + r.lessonId())
				.toList());
	}

	protected static String key(UUID courseId, UUID studentId, UUID lessonId) {
		return courseId + "|" + studentId + "|" + lessonId;
	}

	protected long countAccess() {
		return countRows("lesson_access");
	}

	/** A student of the teacher assigned to the course; no password, so it is cheap to create in numbers. */
	protected UUID enrolledStudent(UUID teacherId, UUID courseId, String name, String email) {
		UUID id = createUser("STUDENT", name, email, null, true);
		assignStudent(teacherId, id);
		assignCourse(courseId, id);
		return id;
	}

	/** Inserts a running live session with a participant row for each student, who must have the lesson open. */
	protected UUID startLiveSession(UUID teacherId, UUID courseId, UUID lessonId, UUID... students) {
		UUID id = UUID.randomUUID();
		jdbc.sql("""
				insert into live_sessions (id, teacher_id, course_id, lesson_id, started_at)
				values (:id, :teacher, :course, :lesson, :started)
				""")
				.param("id", id)
				.param("teacher", teacherId)
				.param("course", courseId)
				.param("lesson", lessonId)
				.param("started", Timestamp.from(Instant.now(clock)))
				.update();
		for (UUID student : students) {
			jdbc.sql("""
					insert into live_session_participants (session_id, course_id, student_id, lesson_id)
					values (:session, :course, :student, :lesson)
					""")
					.param("session", id)
					.param("course", courseId)
					.param("student", student)
					.param("lesson", lessonId)
					.update();
		}
		return id;
	}

	protected Set<UUID> participantsOf(UUID sessionId) {
		return Set.copyOf(jdbc.sql("select student_id from live_session_participants where session_id = :session")
				.param("session", sessionId)
				.query(UUID.class)
				.list());
	}

	protected boolean isRunning(UUID sessionId) {
		return jdbc.sql("select ended_at is null from live_sessions where id = :id")
				.param("id", sessionId)
				.query(Boolean.class)
				.single();
	}
}
