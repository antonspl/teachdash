package com.teachdash.live.domain;

import java.util.UUID;

/** The payload of presence-changed for a student, sent to the teacher streams. */
public record LiveStudentPresence(
		UUID studentId,
		boolean connected) {
}
