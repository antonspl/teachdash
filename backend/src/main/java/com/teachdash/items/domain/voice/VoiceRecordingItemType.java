package com.teachdash.items.domain.voice;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.ItemType;

@Component
public class VoiceRecordingItemType implements ItemType<VoiceRecordingPayload> {

	@Override
	public String code() {
		return "voice-recording";
	}

	@Override
	public Class<VoiceRecordingPayload> payloadClass() {
		return VoiceRecordingPayload.class;
	}

	// STUB (pass 1): a placeholder string that is not the student view; pass 2 builds VoiceRecordingStudentView.
	@Override
	public Object studentView(VoiceRecordingPayload payload) {
		return "STUB";
	}
}
