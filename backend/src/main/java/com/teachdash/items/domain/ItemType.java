package com.teachdash.items.domain;

import java.util.List;

import com.teachdash.common.FieldErrorDetail;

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

	// STUB: pass 2 replaces this with the answer class and check
	default boolean answerable() {
		return false;
	}
}
