package com.teachdash.items.domain;

import java.util.UUID;

/** A media file an item payload references, with the payload field path (for example "pictures[0].mediaId"). */
public record MediaRef(
		String path,
		UUID id) {
}
