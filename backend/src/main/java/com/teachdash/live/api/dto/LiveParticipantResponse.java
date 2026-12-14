package com.teachdash.live.api.dto;

import java.util.UUID;

public record LiveParticipantResponse(
		UUID studentId,
		String name) {
}
