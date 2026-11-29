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
		if (payload == null || payload.url() == null) {
			throw new IllegalStateException("Corrupt video payload");
		}
		YoutubeUrlParser.Match match = YoutubeUrlParser.parse(payload.url())
				.orElseThrow(() -> new IllegalStateException("Corrupt video payload"));
		return new VideoStudentView("youtube", match.videoId(), match.startSeconds(), payload.title());
	}
}
