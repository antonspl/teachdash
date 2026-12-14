package com.teachdash.homework.domain;

import java.util.Collection;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.teachdash.homework.persistence.HomeworkRepository;

/** Tells which items of a student are locked by the current homework that holds them. */
@Component
public class HomeworkLockReader {

	private final HomeworkRepository homework;

	HomeworkLockReader(HomeworkRepository homework) {
		this.homework = homework;
	}

	public Set<UUID> lockedItems(UUID studentId, Collection<UUID> itemIds) {
		return homework.findLockedItems(studentId, itemIds);
	}

	public boolean isLocked(UUID studentId, UUID itemId) {
		return !lockedItems(studentId, Set.of(itemId)).isEmpty();
	}
}
