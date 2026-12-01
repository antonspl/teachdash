package com.teachdash.media.domain;

import java.io.IOException;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.teachdash.media.persistence.MediaFileRepository;

/** The part of the media package that links answer files to answers; used inside the answers transaction. */
@Service
public class AnswerMediaService {

	private static final Logger log = LoggerFactory.getLogger(AnswerMediaService.class);

	private final MediaFileRepository files;
	private final FileStorage storage;

	AnswerMediaService(MediaFileRepository files, FileStorage storage) {
		this.files = files;
		this.storage = storage;
	}

	/**
	 * Serialises the student's linking submits and keeps a cleanup run away from the files: the user row of the
	 * file's teacher FOR SHARE (the cleanup takes it FOR UPDATE), then the student's row FOR UPDATE.
	 */
	public void lockForLinking(UUID studentId, List<UUID> mediaIds) {
		for (UUID mediaId : mediaIds) {
			files.teacherIdOfFile(mediaId).ifPresent(files::lockUserShared);
		}
		files.lockUserForUpdate(studentId);
	}

	/**
	 * Replaces the link rows of the answer and deletes the answer files that are no longer linked: the rows now, the
	 * bytes after the commit (a failed delete is left to the orphan sweep of the cleanup).
	 */
	public void replaceLinks(UUID studentId, UUID itemId, List<UUID> mediaIds) {
		List<UUID> before = files.linkedMediaIds(studentId, itemId);
		files.deleteLinks(studentId, itemId);
		for (UUID mediaId : mediaIds) {
			files.insertLink(studentId, itemId, mediaId);
		}
		Set<UUID> replaced = new HashSet<>(before);
		replaced.removeAll(mediaIds);
		if (replaced.isEmpty()) {
			return;
		}
		List<String> keys = files.deleteAnswerFiles(studentId, replaced);
		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
			@Override
			public void afterCommit() {
				for (String key : keys) {
					try {
						storage.delete(key);
					}
					catch (IOException e) {
						log.warn("Could not delete the bytes of a replaced answer file: {}", e.getClass().getSimpleName());
					}
				}
			}
		});
	}
}
