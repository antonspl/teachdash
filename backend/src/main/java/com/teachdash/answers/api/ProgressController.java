package com.teachdash.answers.api;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.teachdash.answers.api.dto.ProgressResponse;
import com.teachdash.answers.api.dto.StudentProgressResponse;
import com.teachdash.answers.domain.ProgressService;
import com.teachdash.answers.domain.ProgressService.Counts;
import com.teachdash.answers.domain.ProgressService.LessonProgress;
import com.teachdash.answers.domain.ProgressService.Progress;

@RestController
class ProgressController {

	private final ProgressService progress;

	ProgressController(ProgressService progress) {
		this.progress = progress;
	}

	@GetMapping("/api/teacher/courses/{courseId}/students/{studentId}/progress")
	ResponseEntity<ProgressResponse> teacherProgress(
			@PathVariable UUID courseId,
			@PathVariable UUID studentId,
			Principal principal) {
		UUID teacherId = UUID.fromString(principal.getName());
		Progress result = progress.readForTeacher(teacherId, courseId, studentId);
		return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(toResponse(result));
	}

	@GetMapping("/api/student/courses/{courseId}/progress")
	ResponseEntity<StudentProgressResponse> studentProgress(@PathVariable UUID courseId, Principal principal) {
		UUID studentId = UUID.fromString(principal.getName());
		Progress result = progress.readForStudent(studentId, courseId);
		return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(toStudentResponse(result));
	}

	private static StudentProgressResponse toStudentResponse(Progress result) {
		return new StudentProgressResponse(
				result.lessons().stream().map(ProgressController::toStudentLesson).toList(),
				toResponse(result.total()));
	}

	private static StudentProgressResponse.Lesson toStudentLesson(LessonProgress lesson) {
		Counts c = lesson.counts();
		if (!lesson.open()) {
			return new StudentProgressResponse.Lesson(
					lesson.lessonId(), lesson.title(), lesson.position(), false, null, null, null, null, null);
		}
		return new StudentProgressResponse.Lesson(
				lesson.lessonId(),
				lesson.title(),
				lesson.position(),
				true,
				c.answerable(),
				c.correct(),
				c.wrong(),
				c.unchecked(),
				c.unanswered());
	}

	private static ProgressResponse toResponse(Progress result) {
		return new ProgressResponse(
				result.lessons().stream()
						.map(l -> new ProgressResponse.Lesson(
								l.lessonId(),
								l.title(),
								l.position(),
								l.open(),
								l.counts().answerable(),
								l.counts().correct(),
								l.counts().wrong(),
								l.counts().unchecked(),
								l.counts().unanswered()))
						.toList(),
				toResponse(result.total()));
	}

	private static ProgressResponse.Counts toResponse(Counts counts) {
		return new ProgressResponse.Counts(
				counts.answerable(),
				counts.correct(),
				counts.wrong(),
				counts.unchecked(),
				counts.unanswered());
	}
}
