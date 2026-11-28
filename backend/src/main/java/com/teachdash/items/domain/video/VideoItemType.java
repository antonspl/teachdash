package com.teachdash.items.domain.video;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.ItemType;

@Component
public class VideoItemType implements ItemType<VideoPayload> {

	@Override
	public String code() {
		return "video";
	}

	@Override
	public Class<VideoPayload> payloadClass() {
		return VideoPayload.class;
	}

	@Override
	public Object studentView(VideoPayload payload) {
		// STUB: placeholder view, replaced in pass 2
		return new VideoStudentView(null, null, null, null);
	}
}
