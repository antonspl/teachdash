package com.teachdash.enrolment.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.accounts.api.dto.LinkResponse;
import com.teachdash.accounts.api.dto.MailedTo;
import com.teachdash.accounts.domain.MailDelivery;
import com.teachdash.accounts.domain.MailDeliveryProperties;
import com.teachdash.accounts.domain.MailedAccount;
import com.teachdash.common.search.PagedResponse;
import com.teachdash.enrolment.api.dto.MailedStudent;
import com.teachdash.enrolment.api.dto.RegisterStudentRequest;
import com.teachdash.enrolment.api.dto.RegisteredStudent;
import com.teachdash.enrolment.api.dto.UpdateStudentLanguageRequest;
import com.teachdash.enrolment.api.dto.UserSummaryResponse;
import com.teachdash.enrolment.domain.EnrolmentQueryService;
import com.teachdash.enrolment.domain.StudentLanguageService;
import com.teachdash.enrolment.domain.StudentRegistrationService;
import com.teachdash.enrolment.domain.StudentRemovalService;
import com.teachdash.enrolment.domain.StudentResetLinkService;
import com.teachdash.enrolment.domain.UserSummary;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

@RestController
class TeacherStudentController {

	private final StudentRegistrationService registration;
	private final EnrolmentQueryService queries;
	private final StudentRemovalService removal;
	private final StudentResetLinkService resetLinks;
	private final StudentLanguageService languages;
	private final MailDeliveryProperties delivery;

	TeacherStudentController(
			StudentRegistrationService registration,
			EnrolmentQueryService queries,
			StudentRemovalService removal,
			StudentResetLinkService resetLinks,
			StudentLanguageService languages,
			MailDeliveryProperties delivery) {
		this.registration = registration;
		this.queries = queries;
		this.removal = removal;
		this.resetLinks = resetLinks;
		this.languages = languages;
		this.delivery = delivery;
	}

	@PostMapping("/api/teacher/students")
	ResponseEntity<Object> registerStudent(
			@Valid @RequestBody RegisterStudentRequest request,
			Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		if (delivery.delivery() == MailDelivery.SMTP) {
			MailedAccount mailed = registration.registerMailed(
					teacherId,
					request.name(),
					request.email(),
					request.timeZone(),
					request.nativeLanguage());
			return ResponseEntity.status(HttpStatus.CREATED)
					.body(new MailedStudent(mailed.id(), mailed.mailedTo()));
		}
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(RegisteredStudent.of(
						registration.register(
								teacherId,
								request.name(),
								request.email(),
								request.timeZone(),
								request.nativeLanguage())));
	}

	@GetMapping("/api/teacher/students")
	PagedResponse<UserSummaryResponse> listStudents(
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
			@RequestParam(required = false) @Size(max = 200) String q,
			Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		PagedResponse<UserSummary> result = queries.studentsPageOfTeacher(teacherId, q, page, size);
		return new PagedResponse<>(UserSummaryResponse.from(result.items()), result.total());
	}

	@GetMapping("/api/teacher/students/{id}")
	UserSummaryResponse studentDetails(@PathVariable UUID id, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return UserSummaryResponse.from(queries.studentOfTeacher(teacherId, id));
	}

	@PatchMapping("/api/teacher/students/{id}")
	UserSummaryResponse changeLanguage(
			@PathVariable UUID id,
			@Valid @RequestBody UpdateStudentLanguageRequest request,
			Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return UserSummaryResponse.from(languages.change(teacherId, id, request.nativeLanguage()));
	}

	@DeleteMapping("/api/teacher/students/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void removeStudent(@PathVariable UUID id, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		removal.removeStudent(teacherId, id);
	}

	@PostMapping("/api/teacher/students/{id}/reset-link")
	ResponseEntity<Object> issueResetLink(@PathVariable UUID id, Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		if (delivery.delivery() == MailDelivery.SMTP) {
			MailedAccount mailed = resetLinks.issueMailedResetLink(id, teacherId);
			return ResponseEntity.status(HttpStatus.ACCEPTED).body(new MailedTo(mailed.mailedTo()));
		}
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(new LinkResponse(resetLinks.issueResetLink(id, teacherId)));
	}
}
