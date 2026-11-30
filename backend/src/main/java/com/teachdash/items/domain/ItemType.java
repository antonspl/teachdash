package com.teachdash.items.domain;

import java.util.List;
import java.util.UUID;

import com.teachdash.common.FieldErrorDetail;

public interface ItemType<P> {

	String code();

	Class<P> payloadClass();

	Object studentView(P payload);

	default List<FieldErrorDetail> extraChecks(P payload) {
		return List.of();
	}

	default List<UUID> mediaIds(P payload) {
		return List.of();
	}
}
