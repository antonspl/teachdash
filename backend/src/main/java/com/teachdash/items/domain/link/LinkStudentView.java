package com.teachdash.items.domain.link;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record LinkStudentView(
		String url,
		String title,
		String note) {
}
