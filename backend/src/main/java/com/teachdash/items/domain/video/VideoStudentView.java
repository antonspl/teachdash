package com.teachdash.items.domain.video;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record VideoStudentView(
		String provider,
		String videoId,
		Integer startSeconds,
		String title) {
}
