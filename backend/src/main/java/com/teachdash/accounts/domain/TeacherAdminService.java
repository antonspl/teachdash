package com.teachdash.accounts.domain;

import java.util.Optional;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.accounts.persistence.TeacherListRepository;
import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.search.LikePattern;
import com.teachdash.common.search.PagedResponse;

/** Admin operations on teacher accounts (R5, R6, R8). */
@Service
public class TeacherAdminService {

	private final UserRepository users;
	private final TeacherListRepository teacherList;
	private final AccountService accounts;
	private final PasswordLinkService links;
	private final ApplicationEventPublisher events;

	TeacherAdminService(
			UserRepository users,
			TeacherListRepository teacherList,
			AccountService accounts,
			PasswordLinkService links,
			ApplicationEventPublisher events) {
		this.users = users;
		this.teacherList = teacherList;
		this.accounts = accounts;
		this.links = links;
		this.events = events;
	}

	public PagedResponse<User> listTeachers(String q, int page, int size) {
		String pattern = LikePattern.forSearch(q);
		return new PagedResponse<>(
				teacherList.findTeachersPage(pattern, size, (long) page * size),
				teacherList.countTeachers(pattern));
	}

	/** Creates a teacher without a password; returns the id and the set-password link. */
	@Transactional
	public CreatedAccount createTeacher(String name, String email, String timeZone, String nativeLanguage,
			UUID adminId) {
		if (users.findByEmailIgnoreCase(email).isPresent()) {
			throw emailTaken();
		}
		return accounts.createPasswordlessUser(Role.TEACHER, name, email, timeZone, nativeLanguage, adminId);
	}

	/**
	 * Deactivates the teacher and revokes their sessions (session version), then invalidates
	 * their unused links. The user row is always locked before its links.
	 */
	@Transactional
	public void deactivateTeacher(UUID id) {
		if (!users.existsByIdAndRole(id, Role.TEACHER)) {
			throw notFound();
		}
		users.deactivate(id);
		links.invalidateLinks(id);
		events.publishEvent(new TeacherDeactivated(id));
	}

	/** Returns a new set-password link when an inactive teacher never set a password. */
	@Transactional
	public Optional<String> reactivateTeacher(UUID id, UUID adminId) {
		User teacher = requireTeacher(id);
		if (teacher.isActive()) {
			return Optional.empty();
		}
		Optional<String> link = teacher.getPasswordHash() == null
				? Optional.of(links.issueSetPasswordLink(id, adminId))
				: Optional.empty();
		users.reactivate(id);
		return link;
	}

	private User requireTeacher(UUID id) {
		return users.findById(id)
				.filter(user -> user.getRole() == Role.TEACHER)
				.orElseThrow(TeacherAdminService::notFound);
	}

	/** Returns a reset link for the user; the admin's own account is rejected. */
	public String issueResetLink(UUID userId, UUID currentUserId) {
		if (userId.equals(currentUserId)) {
			throw ownAccount();
		}
		return links.issueResetLink(userId, currentUserId);
	}

	private static ApiException ownAccount() {
		return new ApiException(HttpStatus.CONFLICT, "OWN_ACCOUNT");
	}

	private static ApiException emailTaken() {
		return ApiException.field(HttpStatus.CONFLICT, "EMAIL_TAKEN", "email");
	}

	private static ApiException notFound() {
		return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND");
	}
}
