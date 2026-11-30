package com.teachdash.items.domain.image;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.teachdash.common.validation.CanonicalUuidValidator;
import com.teachdash.items.domain.ItemType;
import com.teachdash.items.domain.MediaRef;
import com.teachdash.media.domain.MediaSniffer;

@Component
public class ImageItemType implements ItemType<ImagePayload> {

	private static final String CORRUPT = "Corrupt image payload";

	@Override
	public String code() {
		return "image";
	}

	@Override
	public Class<ImagePayload> payloadClass() {
		return ImagePayload.class;
	}

	@Override
	public Object studentView(ImagePayload payload) {
		UUID mediaId = parsedMediaId(payload);
		return new ImageStudentView("/api/media/" + mediaId, payload.caption(), payload.alt());
	}

	@Override
	public List<MediaRef> mediaRefs(ImagePayload payload) {
		return List.of(new MediaRef("mediaId", parsedMediaId(payload)));
	}

	@Override
	public String mediaKind() {
		return MediaSniffer.IMAGE;
	}

	private static UUID parsedMediaId(ImagePayload payload) {
		if (payload == null || payload.mediaId() == null) {
			throw new IllegalStateException(CORRUPT);
		}
		return CanonicalUuidValidator.parse(payload.mediaId())
				.orElseThrow(() -> new IllegalStateException(CORRUPT));
	}
}
