package com.teachdash.items.domain.photo;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.ItemType;

@Component
public class PhotoAnswerItemType implements ItemType<PhotoAnswerPayload> {

	@Override
	public String code() {
		return "photo-answer";
	}

	@Override
	public Class<PhotoAnswerPayload> payloadClass() {
		return PhotoAnswerPayload.class;
	}

	// STUB (pass 1): a placeholder string that is not the student view; pass 2 builds PhotoAnswerStudentView.
	@Override
	public Object studentView(PhotoAnswerPayload payload) {
		return "STUB";
	}
}
