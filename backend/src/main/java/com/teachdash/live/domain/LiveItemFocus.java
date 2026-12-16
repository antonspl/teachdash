package com.teachdash.live.domain;

import java.util.UUID;

import org.springframework.stereotype.Component;

import com.teachdash.items.domain.ItemLiveFocus;
import com.teachdash.live.persistence.LiveSessionRepository;

@Component
class LiveItemFocus implements ItemLiveFocus {

	private final LiveSessionRepository sessions;

	LiveItemFocus(LiveSessionRepository sessions) {
		this.sessions = sessions;
	}

	@Override
	public void clear(UUID itemId) {
		sessions.clearFocus(itemId);
	}
}
