package com.teachdash.items.domain.embed;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.ItemType;

@Component
public class EmbedItemType implements ItemType<EmbedPayload> {

	private static final String CORRUPT = "Corrupt embed payload";

	@Override
	public String code() {
		return "embed";
	}

	@Override
	public Class<EmbedPayload> payloadClass() {
		return EmbedPayload.class;
	}

	@Override
	public Object studentView(EmbedPayload payload) {
		if (payload == null || payload.title() == null) {
			throw new IllegalStateException(CORRUPT);
		}
		EmbedUrlParser.Match match = EmbedUrlParser.parse(payload.url())
				.orElseThrow(() -> new IllegalStateException(CORRUPT));
		return new EmbedStudentView(match.provider(), match.embedId(), payload.title());
	}
}
