package com.teachdash.studentcontent.api.dto;

import java.util.UUID;

public record StudentCourseResponse(
		UUID id,
		String title,
		String instructionLanguage,
		String targetLanguage) {
}
