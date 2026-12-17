package com.teachdash.lessonaccess.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.courses.persistence.CourseRepository;
import com.teachdash.lessonaccess.persistence.LessonAccessRepository;

@Service
public class LessonAccessService {

	private final UserRepository users;

	private final CourseRepository courses;

	private final LessonAccessRepository access;

	private final Clock clock;

	LessonAccessService(
			UserRepository users,
			CourseRepository courses,
			LessonAccessRepository access,
			Clock clock) {
		this.users = users;
		this.courses = courses;
		this.access = access;
		this.clock = clock;
	}

	@Transactional
	public void open(UUID teacherId, UUID courseId, UUID studentId, UUID lessonId) {
		lockAndCheck(teacherId, courseId, studentId, lessonId);
		Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
		access.insertIfAbsent(courseId, studentId, lessonId, now);
	}

	@Transactional
	public void close(UUID teacherId, UUID courseId, UUID studentId, UUID lessonId) {
		lockAndCheck(teacherId, courseId, studentId, lessonId);
		access.delete(courseId, studentId, lessonId);
	}

	@Transactional
	public void openAllLessons(UUID teacherId, UUID courseId, UUID studentId) {
		lockTeacherAndCourse(teacherId, courseId);
		requireAssigned(courseId, studentId);
		Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
		access.insertAllLessonsIfAbsent(teacherId, courseId, studentId, now);
	}

	@Transactional
	public void closeAllLessons(UUID teacherId, UUID courseId, UUID studentId) {
		lockTeacherAndCourse(teacherId, courseId);
		requireAssigned(courseId, studentId);
		access.deleteAllLessons(teacherId, courseId, studentId);
	}

	@Transactional
	public void openLessonForAll(UUID teacherId, UUID courseId, UUID lessonId) {
		lockTeacherAndCourse(teacherId, courseId);
		requireLessonInCourse(courseId, lessonId);
		Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
		access.insertForAllStudentsIfAbsent(teacherId, courseId, lessonId, now);
	}

	@Transactional
	public void closeLessonForAll(UUID teacherId, UUID courseId, UUID lessonId) {
		lockTeacherAndCourse(teacherId, courseId);
		requireLessonInCourse(courseId, lessonId);
		access.deleteForAllStudents(teacherId, courseId, lessonId);
	}

	@Transactional(readOnly = true)
	public List<LessonAccessItem> list(UUID teacherId, UUID courseId, UUID studentId) {
		courses.findByIdAndTeacher(courseId, teacherId).orElseThrow(ApiException::notFound);
		if (!access.assignedToCourse(courseId, studentId)) {
			throw ApiException.notFound();
		}
		return access.findLessonsWithAccess(courseId, studentId);
	}

	@Transactional(readOnly = true)
	public List<LessonAccessStudent> listStudents(UUID teacherId, UUID courseId, UUID lessonId) {
		courses.findByIdAndTeacher(courseId, teacherId).orElseThrow(ApiException::notFound);
		if (!access.lessonInCourse(courseId, lessonId)) {
			throw ApiException.notFound();
		}
		return access.findStudentsWithAccess(courseId, lessonId);
	}

	private void lockAndCheck(UUID teacherId, UUID courseId, UUID studentId, UUID lessonId) {
		lockTeacherAndCourse(teacherId, courseId);
		requireAssigned(courseId, studentId);
		requireLessonInCourse(courseId, lessonId);
	}

	private void lockTeacherAndCourse(UUID teacherId, UUID courseId) {
		// Teacher row before course row, so lock orders cannot cycle.
		users.findActiveByIdForUpdate(teacherId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
		if (!courses.lockCourse(courseId, teacherId)) {
			throw ApiException.notFound();
		}
	}

	private void requireAssigned(UUID courseId, UUID studentId) {
		if (!access.assignedToCourse(courseId, studentId)) {
			throw ApiException.notFound();
		}
	}

	private void requireLessonInCourse(UUID courseId, UUID lessonId) {
		if (!access.lessonInCourse(courseId, lessonId)) {
			throw ApiException.notFound();
		}
	}
}
