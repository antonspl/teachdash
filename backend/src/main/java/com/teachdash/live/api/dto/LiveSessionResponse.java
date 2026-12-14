package com.teachdash.live.api.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

// STUB: pass 2 fills it from the stored session
public record LiveSessionResponse(
		UUID id,
		UUID courseId,
		UUID lessonId,
		Instant startedAt,
		Instant endedAt,
		List<LiveParticipantResponse> participants) {
}
