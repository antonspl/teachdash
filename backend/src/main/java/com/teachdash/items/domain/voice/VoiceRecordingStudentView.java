package com.teachdash.items.domain.voice;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record VoiceRecordingStudentView(
		String prompt,
		String text,
		int timeLimitSeconds) {
}
