package com.teachdash.live.domain;

import java.util.UUID;

public record LiveParticipantResponse(
		UUID studentId,
		String name) {
}
