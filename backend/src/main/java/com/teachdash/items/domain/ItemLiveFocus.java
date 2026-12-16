package com.teachdash.items.domain;

import java.util.UUID;

/** Live lesson state that points at an item; implemented by the live package. */
public interface ItemLiveFocus {

	/** Clears the focus on the item in every live session, keeping the followed part and the state time. */
	void clear(UUID itemId);
}
