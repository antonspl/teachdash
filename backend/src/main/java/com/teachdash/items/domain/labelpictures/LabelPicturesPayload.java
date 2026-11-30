package com.teachdash.items.domain.labelpictures;

import java.util.List;

// STUB: pass 2 adds the constraints
public record LabelPicturesPayload(
		String mode,
		List<LabelPicture> pictures,
		List<String> extraLabels) {
}
