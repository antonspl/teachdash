package com.teachdash.items.domain.labelpictures;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.ItemType;

@Component
public class LabelPicturesItemType implements ItemType<LabelPicturesPayload> {

	@Override
	public String code() {
		return "label-pictures";
	}

	@Override
	public Class<LabelPicturesPayload> payloadClass() {
		return LabelPicturesPayload.class;
	}

	// STUB: pass 2 builds the real student view
	@Override
	public Object studentView(LabelPicturesPayload payload) {
		return new LabelPicturesStudentView(null, null, null);
	}
}
