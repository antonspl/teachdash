package com.teachdash.accounts.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.accounts.api.dto.CreateTeacherRequest;
import com.teachdash.accounts.api.dto.CreatedTeacherMailed;
import com.teachdash.accounts.api.dto.LinkResponse;
import com.teachdash.accounts.api.dto.MailedTo;
import com.teachdash.accounts.api.dto.SetPasswordLinkResponse;
import com.teachdash.accounts.api.dto.TeacherResponse;
import com.teachdash.accounts.domain.CreatedAccount;
import com.teachdash.accounts.domain.MailDelivery;
import com.teachdash.accounts.domain.MailDeliveryProperties;
import com.teachdash.accounts.domain.MailedAccount;
import com.teachdash.accounts.domain.TeacherAdminService;
import com.teachdash.accounts.domain.User;
import com.teachdash.common.search.PagedResponse;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

/** Admin-only; the role rule is in SecurityConfig. */
@RestController
@RequestMapping("/api/admin")
class AdminController {

	private final TeacherAdminService teachers;
	private final MailDeliveryProperties delivery;

	AdminController(TeacherAdminService teachers, MailDeliveryProperties delivery) {
		this.teachers = teachers;
		this.delivery = delivery;
	}

	@GetMapping("/teachers")
	PagedResponse<TeacherResponse> listTeachers(
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
			@RequestParam(required = false) @Size(max = 200) String q) {
		PagedResponse<User> result = teachers.listTeachers(q, page, size);
		return new PagedResponse<>(result.items().stream().map(TeacherResponse::of).toList(), result.total());
	}

	@PostMapping("/teachers")
	ResponseEntity<Object> createTeacher(@Valid @RequestBody CreateTeacherRequest request, Principal principal) {
		UUID adminId = UUID.fromString(principal.getName());
		if (delivery.delivery() == MailDelivery.SMTP) {
			MailedAccount created = teachers.createTeacherMailed(
					request.name(),
					request.email(),
					request.timeZone(),
					request.nativeLanguage(),
					adminId);
			return ResponseEntity.status(HttpStatus.CREATED)
					.body(new CreatedTeacherMailed(created.id(), created.mailedTo()));
		}
		CreatedAccount created = teachers.createTeacher(
				request.name(),
				request.email(),
				request.timeZone(),
				request.nativeLanguage(),
				adminId);
		return ResponseEntity.status(HttpStatus.CREATED).body(created);
	}

	@PostMapping("/teachers/{id}/deactivate")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void deactivate(@PathVariable UUID id) {
		teachers.deactivateTeacher(id);
	}

	/** 200 with a new set-password link (or the address it was mailed to) if the teacher never set a password, otherwise 204. */
	@PostMapping("/teachers/{id}/reactivate")
	ResponseEntity<Object> reactivate(@PathVariable UUID id, Principal principal) {
		UUID adminId = UUID.fromString(principal.getName());
		if (delivery.delivery() == MailDelivery.SMTP) {
			return teachers.reactivateTeacherMailed(id, adminId)
					.<ResponseEntity<Object>>map(address -> ResponseEntity.ok(new MailedTo(address)))
					.orElseGet(() -> ResponseEntity.noContent().build());
		}
		return teachers.reactivateTeacher(id, adminId)
				.<ResponseEntity<Object>>map(link -> ResponseEntity.ok(new SetPasswordLinkResponse(link)))
				.orElseGet(() -> ResponseEntity.noContent().build());
	}

	@PostMapping("/users/{id}/reset-link")
	ResponseEntity<Object> resetLink(@PathVariable UUID id, Principal principal) {
		UUID adminId = UUID.fromString(principal.getName());
		if (delivery.delivery() == MailDelivery.SMTP) {
			String address = teachers.issueResetLinkMailed(id, adminId);
			return ResponseEntity.status(HttpStatus.ACCEPTED).body(new MailedTo(address));
		}
		return ResponseEntity.status(HttpStatus.CREATED).body(new LinkResponse(teachers.issueResetLink(id, adminId)));
	}
}
