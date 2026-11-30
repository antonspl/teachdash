package com.teachdash.items.domain.audio;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.ItemType;

// STUB: the student view is a placeholder and there are no media ids; pass 2 rewrites it.
@Component
public class AudioItemType implements ItemType<AudioPayload> {

	@Override
	public String code() {
		return "audio";
	}

	@Override
	public Class<AudioPayload> payloadClass() {
		return AudioPayload.class;
	}

	@Override
	public Object studentView(AudioPayload payload) {
		return new AudioStudentView("STUB", null);
	}
}
