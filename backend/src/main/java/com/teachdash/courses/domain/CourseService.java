package com.teachdash.courses.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.postgresql.util.PSQLException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.search.LikePattern;
import com.teachdash.common.search.PagedResponse;
import com.teachdash.courses.persistence.CourseRepository;

@Service
public class CourseService {

	private static final String TITLE_INDEX = "courses_teacher_title_uq";

	private final UserRepository users;

	private final CourseRepository courses;

	private final Clock clock;

	private final int maxPerTeacher;

	CourseService(
			UserRepository users,
			CourseRepository courses,
			Clock clock,
			@Value("${teachdash.courses.max-per-teacher}") int maxPerTeacher) {
		this.users = users;
		this.courses = courses;
		this.clock = clock;
		this.maxPerTeacher = maxPerTeacher;
	}

	@Transactional
	public Course create(
			UUID teacherId,
			String title,
			String instructionLanguage,
			String targetLanguage) {
		// The row lock serialises the limit check, so parallel requests cannot pass it together.
		users.findActiveByIdForUpdate(teacherId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
		return createLocked(teacherId, title, instructionLanguage, targetLanguage);
	}

	/** The limit check and the insert; the caller holds the teacher's user row lock and the transaction. */
	@Transactional(propagation = Propagation.MANDATORY)
	public Course createLocked(
			UUID teacherId,
			String title,
			String instructionLanguage,
			String targetLanguage) {
		if (limitReached(teacherId)) {
			throw new ApiException(HttpStatus.CONFLICT, "COURSE_LIMIT_REACHED");
		}
		Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
		Course course = new Course(
				UUID.randomUUID(),
				teacherId,
				title,
				instructionLanguage,
				targetLanguage,
				now,
				now);
		try {
			courses.insert(course);
		}
		catch (DuplicateKeyException e) {
			throw translateDuplicate(e);
		}
		return course;
	}

	private boolean limitReached(UUID teacherId) {
		return courses.countByTeacher(teacherId) >= maxPerTeacher;
	}

	/** Whether a course with this title would pass the limit and title checks now; the insert under the lock decides. */
	public boolean canCreate(UUID teacherId, String title) {
		return !limitReached(teacherId) && !courses.titleTaken(teacherId, title);
	}

	@Transactional
	public Course rename(UUID teacherId, UUID id, String title) {
		// Gives 401 if the teacher was deactivated after the session filter, and serialises the teacher's course writes.
		users.findActiveByIdForUpdate(teacherId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
		Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
		int updated;
		try {
			updated = courses.updateTitle(id, teacherId, title, now);
		}
		catch (DuplicateKeyException e) {
			throw translateDuplicate(e);
		}
		if (updated == 0) {
			throw ApiException.notFound();
		}
		return courses.findByIdAndTeacher(id, teacherId).orElseThrow(ApiException::notFound);
	}

	@Transactional
	public void delete(UUID teacherId, UUID id) {
		// The user row is locked before the course row, as in rename, to avoid a deadlock.
		users.findActiveByIdForUpdate(teacherId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
		if (!courses.lockCourse(id, teacherId)) {
			throw ApiException.notFound();
		}
		// Assignments first, so locks follow the answer submit order (assignment, access, item).
		courses.deleteAssignments(id);
		courses.delete(id, teacherId);
	}

	@Transactional(readOnly = true)
	public PagedResponse<Course> listPage(UUID teacherId, String q, int page, int size) {
		String pattern = LikePattern.forSearch(q);
		long offset = (long) page * size;
		return new PagedResponse<>(
				courses.findPageByTeacher(teacherId, pattern, size, offset),
				courses.countPageByTeacher(teacherId, pattern));
	}

	@Transactional(readOnly = true)
	public Course get(UUID teacherId, UUID id) {
		return courses.findByIdAndTeacher(id, teacherId).orElseThrow(ApiException::notFound);
	}

	private static RuntimeException translateDuplicate(DuplicateKeyException e) {
		if (!violatesTitleIndex(e)) {
			return e;
		}
		return ApiException.field(HttpStatus.CONFLICT, "TITLE_TAKEN", "title");
	}

	private static boolean violatesTitleIndex(DuplicateKeyException e) {
		for (Throwable cause = e; cause != null; cause = cause.getCause()) {
			if (cause instanceof PSQLException psql
					&& psql.getServerErrorMessage() != null
					&& TITLE_INDEX.equals(psql.getServerErrorMessage().getConstraint())) {
				return true;
			}
		}
		return false;
	}
}
