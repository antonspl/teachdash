package com.teachdash.items.domain;

import java.util.List;

import com.teachdash.common.FieldErrorDetail;

import tools.jackson.databind.JsonNode;

public interface ItemType<P> {

	String code();

	Class<P> payloadClass();

	Object studentView(P payload);

	default List<FieldErrorDetail> extraChecks(P payload) {
		return List.of();
	}

	default List<MediaRef> mediaRefs(P payload) {
		return List.of();
	}

	/** The kind of media file the item references; used only when mediaRefs is not empty. */
	default String mediaKind() {
		return null;
	}

	/** Whether a student can answer an item of this type. */
	default boolean answerable() {
		return false;
	}

	/**
	 * Validates the raw JSON body of a submit against the stored payload; the errors are sorted as strings by
	 * field. A missing or null body is a null or missing node.
	 */
	default List<FieldErrorDetail> validateAnswer(P payload, JsonNode body) {
		throw new UnsupportedOperationException("Not answerable: " + code());
	}

	/** The result of a body that passed {@link #validateAnswer}. */
	default AnswerResult check(P payload, JsonNode body) {
		throw new UnsupportedOperationException("Not answerable: " + code());
	}
}
