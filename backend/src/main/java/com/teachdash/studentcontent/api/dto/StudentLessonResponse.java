package com.teachdash.studentcontent.api.dto;

import java.util.List;
import java.util.UUID;

public record StudentLessonResponse(
		UUID id,
		String title,
		List<StudentPartResponse> parts) {
}
