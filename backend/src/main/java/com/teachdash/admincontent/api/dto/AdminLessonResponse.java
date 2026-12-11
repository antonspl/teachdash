package com.teachdash.admincontent.api.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.teachdash.admincontent.domain.AdminContentService.LessonWithParts;

public record AdminLessonResponse(
		UUID id,
		String title,
		int position,
		Instant createdAt,
		Instant updatedAt,
		List<AdminPartResponse> parts) {

	public static AdminLessonResponse from(LessonWithParts source) {
		return new AdminLessonResponse(
				source.lesson().id(),
				source.lesson().title(),
				source.lesson().position(),
				source.lesson().createdAt(),
				source.lesson().updatedAt(),
				source.parts().stream().map(AdminPartResponse::from).toList());
	}
}
