package com.teachdash.items.domain.labelpictures;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record LabelPicturesStudentView(
		String mode,
		List<StudentPicture> pictures,
		List<String> labels) {
}
