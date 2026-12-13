package com.teachdash.answers.api;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.answers.api.dto.StudentAnswerResponse;
import com.teachdash.answers.api.dto.TeacherAnswerResponse;
import com.teachdash.answers.api.dto.UncheckedAnswerResponse;
import com.teachdash.answers.domain.AnswerReadService;

@RestController
class AnswerReadController {

	private final AnswerReadService answers;

	AnswerReadController(AnswerReadService answers) {
		this.answers = answers;
	}

	@GetMapping("/api/student/courses/{courseId}/lessons/{lessonId}/answers")
	List<StudentAnswerResponse> studentAnswers(
			@PathVariable UUID courseId,
			@PathVariable UUID lessonId,
			Principal principal) {
		UUID studentId = UUID.fromString(principal.getName());
		return answers.readForStudent(studentId, courseId, lessonId).stream()
				.map(a -> new StudentAnswerResponse(
						a.itemId(),
						a.result(),
						a.answer(),
						a.submittedAt(),
						a.itemChanged(),
						a.acceptedAnswers(),
						a.marks(),
						a.checkedAt(),
						a.comment(),
						a.commentedAt(),
						null)) // STUB: previous is always null until pass 2
				.toList();
	}

	@GetMapping("/api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/answers")
	List<TeacherAnswerResponse> teacherAnswers(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			@PathVariable UUID lessonId,
			Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return answers.readForTeacher(teacherId, courseId, studentId, lessonId).stream()
				.map(a -> new TeacherAnswerResponse(
						a.itemId(),
						a.result(),
						a.answer(),
						a.submittedAt(),
						a.itemChanged(),
						a.acceptedAnswers(),
						a.marks(),
						a.checkedAt(),
						a.comment(),
						a.commentedAt(),
						null, // STUB: previous is always null until pass 2
						new TeacherAnswerResponse.Item(a.item().type(), a.item().title(), a.item().payload())))
				.toList();
	}

	@GetMapping("/api/teacher/courses/{courseId}/students/{studentId}/answers/unchecked")
	List<UncheckedAnswerResponse> uncheckedAnswers(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		return answers.readUnchecked(teacherId, courseId, studentId).stream()
				.map(a -> new UncheckedAnswerResponse(
						a.lessonId(),
						a.lessonTitle(),
						a.itemId(),
						a.itemType(),
						a.itemTitle(),
						a.submittedAt()))
				.toList();
	}
}
