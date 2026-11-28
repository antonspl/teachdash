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

	// STUB: returns a placeholder; pass 2 builds the allowlist view (design D4).
	@Override
	public Object studentView(LinkPayload payload) {
		return null;
	}
}
