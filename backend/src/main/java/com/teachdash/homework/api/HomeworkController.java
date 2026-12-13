package com.teachdash.homework.api;

import java.util.List;
import java.util.UUID;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.homework.api.dto.HomeworkListEntry;
import com.teachdash.homework.api.dto.HomeworkResponse;
import com.teachdash.homework.domain.HomeworkService;

import tools.jackson.databind.JsonNode;

// STUB (pass 1): every endpoint answers 501 through the stub service and the body is not read; pass 2 rewrites it
// (with the request records of the design).
@RestController
@RequestMapping("/api/teacher/courses/{courseId}/students/{studentId}/homework")
class HomeworkController {

	private final HomeworkService homework;

	HomeworkController(HomeworkService homework) {
		this.homework = homework;
	}

	@PostMapping
	HomeworkResponse create(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			@RequestBody(required = false) JsonNode body) {
		homework.notImplemented();
		return null;
	}

	@GetMapping
	List<HomeworkListEntry> list(@PathVariable UUID courseId, @PathVariable UUID studentId) {
		homework.notImplemented();
		return null;
	}

	@GetMapping("/{homeworkId}")
	HomeworkResponse read(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			@PathVariable UUID homeworkId) {
		homework.notImplemented();
		return null;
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
