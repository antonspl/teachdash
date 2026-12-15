package com.teachdash.live.domain;

import java.util.UUID;

/** A participant in the presence of the state event; no name. */
public record LivePresenceEntry(
		UUID studentId,
		boolean connected) {
}
