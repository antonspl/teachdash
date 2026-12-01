package com.teachdash.items.domain.audio;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record AudioStudentView(
		String url,
		String script) {
}
