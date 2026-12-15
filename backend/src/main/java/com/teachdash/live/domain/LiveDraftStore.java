package com.teachdash.live.domain;

import java.util.UUID;

import org.springframework.stereotype.Component;

// STUB: pass 2 replaces this with the in-memory store of drafts (live-lesson R13, R14).
@Component
public class LiveDraftStore {

	/** The stub always answers true, so a test that reads it stays red until the store is real. */
	public boolean holdsDraftsOf(UUID sessionId) {
		return true;
	}
}
