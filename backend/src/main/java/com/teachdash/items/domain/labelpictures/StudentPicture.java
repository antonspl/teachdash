package com.teachdash.items.domain.labelpictures;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record StudentPicture(
		String url,
		String alt) {
}
