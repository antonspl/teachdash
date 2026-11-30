package com.teachdash.items.domain.image;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ImageStudentView(
		String url,
		String caption,
		String alt) {
}
