package com.teachdash.items.domain.image;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.ItemType;

@Component
public class ImageItemType implements ItemType<ImagePayload> {

	@Override
	public String code() {
		return "image";
	}

	@Override
	public Class<ImagePayload> payloadClass() {
		return ImagePayload.class;
	}

	// STUB: returns a placeholder; pass 2 builds the real view.
	@Override
	public Object studentView(ImagePayload payload) {
		return new ImageStudentView("STUB", null, null);
	}
}
