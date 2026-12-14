package com.teachdash.live.domain;

import java.util.UUID;

/** The part and item the teacher follows; the payload of state-changed. */
public record LiveFollowState(
		UUID partId,
		UUID itemId) {
}
