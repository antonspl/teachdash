package com.teachdash.live.domain;

import java.util.UUID;

/** The payload of the draft-changed event: ids only. */
public record LiveDraftChanged(
		UUID studentId,
		UUID itemId) {
}
