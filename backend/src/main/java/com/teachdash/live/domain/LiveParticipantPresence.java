package com.teachdash.live.domain;

import java.util.UUID;

public record LiveParticipantPresence(
		UUID studentId,
		String name,
		boolean connected) {
}
