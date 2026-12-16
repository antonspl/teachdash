package com.teachdash.items.domain;

import java.util.UUID;

/** Removes the student data of an item that leaves its lesson; implemented by the answers package. */
public interface ItemAnswerCleanup {

	record Removed(
			int answers,
			int homeworkItems) {
	}

	/**
	 * Deletes the answers, their files and the homework rows of the item for all students, after taking the
	 * locks of the answer submit in student id order.
	 */
	Removed removeAllOfItem(UUID courseId, UUID lessonId, UUID itemId);
}
