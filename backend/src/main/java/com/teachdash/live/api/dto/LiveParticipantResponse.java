package com.teachdash.live.api.dto;

import java.util.UUID;

// STUB: pass 2 fills it from the stored participant
public record LiveParticipantResponse(
		UUID studentId,
		String name) {
}
