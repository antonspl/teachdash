package com.teachdash.homework.api;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.answers.api.AnswerRequestBody;
import com.teachdash.homework.api.dto.HomeworkItemResponse;
import com.teachdash.homework.api.dto.HomeworkListEntry;
import com.teachdash.homework.api.dto.HomeworkResponse;
import com.teachdash.homework.domain.HomeworkService;
import com.teachdash.homework.domain.HomeworkView;

import jakarta.servlet.http.HttpServletRequest;
import tools.jackson.databind.JsonNode;

// STUB (pass 1): PATCH, DELETE and the item PUT and DELETE answer 501 through the service until the edit slice.
@RestController
@RequestMapping("/api/teacher/courses/{courseId}/students/{studentId}/homework")
class HomeworkController {

	private final HomeworkService homework;

	HomeworkController(HomeworkService homework) {
		this.homework = homework;
	}

	@PostMapping
	ResponseEntity<HomeworkResponse> create(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			HttpServletRequest request,
			Principal principal) {
		HomeworkView created = homework.create(UUID.fromString(principal.getName()), courseId, studentId,
				AnswerRequestBody.read(request));
		return ResponseEntity.status(HttpStatus.CREATED).cacheControl(CacheControl.noStore()).body(toResponse(created));
	}

	@GetMapping
	ResponseEntity<List<HomeworkListEntry>> list(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			Principal principal) {
		List<HomeworkListEntry> entries = homework.list(UUID.fromString(principal.getName()), courseId, studentId)
				.stream()
				.map(h -> new HomeworkListEntry(
						h.id(),
						h.title(),
						h.dueDate(),
						h.status(),
						h.itemCount(),
						h.createdAt()))
				.toList();
		return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(entries);
	}

	@GetMapping("/{homeworkId}")
	ResponseEntity<HomeworkResponse> read(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			@PathVariable UUID homeworkId,
			Principal principal) {
		HomeworkView found = homework.read(UUID.fromString(principal.getName()), courseId, studentId, homeworkId);
		return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(toResponse(found));
	}

	private static HomeworkResponse toResponse(HomeworkView h) {
		return new HomeworkResponse(
				h.id(),
				h.title(),
				h.instruction(),
				h.dueDate(),
				h.status(),
				h.createdAt(),
				h.sentAt(),
				h.completedAt(),
				h.reviewComment(),
				h.reviewCommentAt(),
				h.items().stream()
						.map(i -> new HomeworkItemResponse(
								i.itemId(),
								i.lessonId(),
								i.lessonTitle(),
								i.type(),
								i.title(),
								i.state()))
						.toList());
	}

	@PatchMapping("/{homeworkId}")
	HomeworkResponse patch(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			@PathVariable UUID homeworkId,
			@RequestBody(required = false) JsonNode body) {
		homework.notImplemented();
		return null;
	}

	@DeleteMapping("/{homeworkId}")
	void delete(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			@PathVariable UUID homeworkId) {
		homework.notImplemented();
	}

	@PutMapping("/{homeworkId}/items/{itemId}")
	HomeworkResponse addItem(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			@PathVariable UUID homeworkId,
			@PathVariable UUID itemId) {
		homework.notImplemented();
		return null;
	}

	@DeleteMapping("/{homeworkId}/items/{itemId}")
	HomeworkResponse removeItem(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			@PathVariable UUID homeworkId,
			@PathVariable UUID itemId) {
		homework.notImplemented();
		return null;
	}
}
