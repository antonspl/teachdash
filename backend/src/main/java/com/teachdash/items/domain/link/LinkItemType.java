package com.teachdash.items.domain.link;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.ItemType;

@Component
public class LinkItemType implements ItemType<LinkPayload> {

	@Override
	public String code() {
		return "link";
	}

	@Override
	public Class<LinkPayload> payloadClass() {
		return LinkPayload.class;
	}

	@Override
	public Object studentView(LinkPayload payload) {
		if (payload == null || payload.url() == null || payload.title() == null) {
			throw new IllegalStateException("Corrupt link payload");
		}
		return new LinkStudentView(payload.url(), payload.title(), payload.note());
	}
}
