package com.teachdash.items.domain.audio;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.teachdash.common.validation.CanonicalUuidValidator;
import com.teachdash.items.domain.ItemType;
import com.teachdash.items.domain.MediaRef;
import com.teachdash.media.domain.MediaSniffer;

@Component
public class AudioItemType implements ItemType<AudioPayload> {

	private static final String CORRUPT = "Corrupt audio payload";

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
		UUID mediaId = parsedMediaId(payload);
		String script = Boolean.TRUE.equals(payload.scriptHidden()) ? null : payload.script();
		return new AudioStudentView("/api/media/" + mediaId, script);
	}

	@Override
	public List<MediaRef> mediaRefs(AudioPayload payload) {
		return List.of(new MediaRef("mediaId", parsedMediaId(payload)));
	}

	@Override
	public String mediaKind() {
		return MediaSniffer.AUDIO;
	}

	private static UUID parsedMediaId(AudioPayload payload) {
		if (payload == null || payload.mediaId() == null) {
			throw new IllegalStateException(CORRUPT);
		}
		return CanonicalUuidValidator.parse(payload.mediaId())
				.orElseThrow(() -> new IllegalStateException(CORRUPT));
	}
}
