package com.teachdash.live.domain;

import java.util.UUID;

/** Published inside the transaction of a PUT that changed the state; the hub reads the stored state. */
public record LiveStateChanged(
		UUID sessionId) {
}
