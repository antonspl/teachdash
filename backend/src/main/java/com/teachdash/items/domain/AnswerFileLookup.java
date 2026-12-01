package com.teachdash.items.domain;

import java.util.UUID;

/** The answer files an item type may ask about; implemented by the media package. */
public interface AnswerFileLookup {

	/**
	 * True when the file is a free answer file of the student for this item.
	 * It belongs to the student and was uploaded for the student's current teacher.
	 * No answer other than the student's answer to the item links it.
	 * Its kind is the required one, "audio" or "image".
	 */
	boolean isFreeAnswerFile(UUID studentId, UUID itemId, UUID mediaId, String kind);
}
