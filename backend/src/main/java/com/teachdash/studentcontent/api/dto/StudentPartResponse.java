package com.teachdash.studentcontent.api.dto;

import java.util.List;
import java.util.UUID;

public record StudentPartResponse(
		UUID id,
		String title,
		List<StudentItemResponse> items) {
}
