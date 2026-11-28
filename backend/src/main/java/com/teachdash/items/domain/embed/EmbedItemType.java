package com.teachdash.items.domain.embed;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.ItemType;

@Component
public class EmbedItemType implements ItemType<EmbedPayload> {

	@Override
	public String code() {
		return "embed";
	}

	@Override
	public Class<EmbedPayload> payloadClass() {
		return EmbedPayload.class;
	}

	// STUB: an all-null view (tasks 3.3)
	@Override
	public Object studentView(EmbedPayload payload) {
		return new EmbedStudentView(null, null, null);
	}
}
