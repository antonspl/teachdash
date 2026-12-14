package com.teachdash.live.api.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record LiveSessionResponse(
		UUID id,
		UUID courseId,
		UUID lessonId,
		Instant startedAt,
		Instant endedAt,
		List<LiveParticipantResponse> participants) {
}
