package com.teachdash.sharelinks.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.TokenGenerator;
import com.teachdash.common.TokenHash;
import com.teachdash.sharelinks.persistence.ShareLinkRepository;

@Service
public class ShareLinkService {

	private final UserRepository users;
	private final ShareLinkRepository links;
	private final Clock clock;
	private final String baseUrl;

	ShareLinkService(
			UserRepository users,
			ShareLinkRepository links,
			Clock clock,
			@Value("${APP_BASE_URL}") String baseUrl) {
		this.users = users;
		this.links = links;
		this.clock = clock;
		this.baseUrl = baseUrl.endsWith("/")
				? baseUrl.substring(0, baseUrl.length() - 1)
				: baseUrl;
	}

	/** The link as seen by the teacher: the url is set only right after creation, when the token is known. */
	public record ShareLinkView(
			boolean active,
			Instant createdAt,
			String link) {

		@Override
		public String toString() {
			return "ShareLinkView[active=" + active + "]";
		}
	}

	@Transactional(readOnly = true)
	public ShareLinkView viewCourse(UUID teacherId, UUID courseId) {
		if (!links.courseExists(courseId, teacherId)) {
			throw ApiException.notFound();
		}
		return view(links.findCourseLinkCreatedAt(courseId, teacherId));
	}

	@Transactional
	public ShareLinkView createCourse(UUID teacherId, UUID courseId) {
		lockOwnCourse(teacherId, courseId);
		String token = TokenGenerator.generate();
		Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
		links.upsertCourseLink(teacherId, courseId, TokenHash.sha256Hex(token), now);
		return new ShareLinkView(true, now, url(token));
	}

	@Transactional
	public void disableCourse(UUID teacherId, UUID courseId) {
		lockOwnCourse(teacherId, courseId);
		links.deleteCourseLink(courseId, teacherId);
	}

	@Transactional(readOnly = true)
	public ShareLinkView viewLesson(UUID teacherId, UUID courseId, UUID lessonId) {
		if (!links.courseExists(courseId, teacherId) || !links.lessonExists(courseId, lessonId, teacherId)) {
			throw ApiException.notFound();
		}
		return view(links.findLessonLinkCreatedAt(lessonId, teacherId));
	}

	@Transactional
	public ShareLinkView createLesson(UUID teacherId, UUID courseId, UUID lessonId) {
		lockOwnLesson(teacherId, courseId, lessonId);
		String token = TokenGenerator.generate();
		Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
		links.upsertLessonLink(teacherId, lessonId, TokenHash.sha256Hex(token), now);
		return new ShareLinkView(true, now, url(token));
	}

	@Transactional
	public void disableLesson(UUID teacherId, UUID courseId, UUID lessonId) {
		lockOwnLesson(teacherId, courseId, lessonId);
		links.deleteLessonLink(lessonId, teacherId);
	}

	/** Finds the target of a share link; empty for an unknown, blank or revoked token and for an inactive owner. */
	@Transactional(readOnly = true)
	public Optional<ShareTarget> findByToken(String token) {
		if (token == null || token.isBlank()) {
			return Optional.empty();
		}
		return links.findActiveTarget(TokenHash.sha256Hex(token));
	}

	private void lockOwnCourse(UUID teacherId, UUID courseId) {
		// A parallel deactivation updates the user row, so it either finishes first (401 here)
		// or waits until this commits and then deletes the link.
		users.findActiveByIdForUpdate(teacherId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
		if (!links.lockCourse(courseId, teacherId)) {
			throw ApiException.notFound();
		}
	}

	private void lockOwnLesson(UUID teacherId, UUID courseId, UUID lessonId) {
		lockOwnCourse(teacherId, courseId);
		if (!links.lessonExists(courseId, lessonId, teacherId)) {
			throw ApiException.notFound();
		}
	}

	private static ShareLinkView view(Optional<Instant> createdAt) {
		return createdAt
				.map(at -> new ShareLinkView(true, at, null))
				.orElse(new ShareLinkView(false, null, null));
	}

	private String url(String token) {
		return baseUrl + "/share#token=" + token;
	}
}
