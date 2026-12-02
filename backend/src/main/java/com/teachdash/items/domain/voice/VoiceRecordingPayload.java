package com.teachdash.items.domain.voice;

import com.teachdash.common.validation.NotBlankIfPresent;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record VoiceRecordingPayload(
		@NotBlank @Size(max = VoiceRecordingPayload.MAX_TEXT_LENGTH) String prompt,
		@NotBlankIfPresent @Size(max = VoiceRecordingPayload.MAX_TEXT_LENGTH) String text,
		@NotNull @Min(VoiceRecordingPayload.MIN_TIME_LIMIT) @Max(VoiceRecordingPayload.MAX_TIME_LIMIT) Integer timeLimitSeconds) {

	static final int MAX_TEXT_LENGTH = 20000;

	static final int MIN_TIME_LIMIT = 1;

	static final int MAX_TIME_LIMIT = 180;
}
