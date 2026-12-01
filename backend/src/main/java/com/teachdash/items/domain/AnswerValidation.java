package com.teachdash.items.domain;

import java.util.List;

import com.teachdash.common.FieldErrorDetail;

import tools.jackson.databind.JsonNode;

/** The answer value to store and the errors found in the body. */
public record AnswerValidation(
		JsonNode value,
		List<FieldErrorDetail> errors) {
}
