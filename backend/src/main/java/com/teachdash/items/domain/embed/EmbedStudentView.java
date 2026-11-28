package com.teachdash.items.domain.embed;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record EmbedStudentView(
		String provider,
		String embedId,
		String title) {
}
