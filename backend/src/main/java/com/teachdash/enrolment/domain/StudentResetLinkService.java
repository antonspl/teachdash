package com.teachdash.enrolment.domain;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.accounts.domain.MailedAccount;
import com.teachdash.accounts.domain.PasswordLinkService;
import com.teachdash.accounts.domain.TokenPurpose;
import com.teachdash.accounts.domain.User;
import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.enrolment.persistence.TeacherStudentRepository;

@Service
public class StudentResetLinkService {

	private final UserRepository users;

	private final TeacherStudentRepository assignments;

	private final PasswordLinkService links;

	private final TeacherMailLimiter mailLimiter;

	StudentResetLinkService(
			UserRepository users,
			TeacherStudentRepository assignments,
			PasswordLinkService links,
			TeacherMailLimiter mailLimiter) {
		this.users = users;
		this.assignments = assignments;
		this.links = links;
		this.mailLimiter = mailLimiter;
	}

	@Transactional
	public String issueResetLink(UUID studentId, UUID teacherId) {
		requireOwnStudent(studentId, teacherId);
		return links.issueResetLink(studentId, teacherId);
	}

	/** Queues the reset-password mail in the same transaction; returns the stored address. */
	@Transactional
	public MailedAccount issueMailedResetLink(UUID studentId, UUID teacherId) {
		requireOwnStudent(studentId, teacherId);
		mailLimiter.take(teacherId);
		User student = links.issueMailedLink(studentId, teacherId, TokenPurpose.RESET_PASSWORD);
		return new MailedAccount(studentId, student.getEmail());
	}

	private void requireOwnStudent(UUID studentId, UUID teacherId) {
		// Removal of this student by the same teacher takes this lock too, so the assignment
		// checked below cannot disappear before the link is stored. A teacher deactivated
		// after the session check is not found here and gets 401.
		users.findActiveByIdForUpdate(teacherId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
		if (!assignments.exists(teacherId, studentId)) {
			throw ApiException.notFound();
		}
	}
}
