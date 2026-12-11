package com.teachdash.sharelinks.domain;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import com.teachdash.accounts.domain.TeacherDeactivated;
import com.teachdash.sharelinks.persistence.ShareLinkRepository;

/** Runs synchronously in the deactivation transaction, so a failure rolls it back; links are not restored. */
@Component
class ShareLinkDeactivationListener {

	private final ShareLinkRepository links;

	ShareLinkDeactivationListener(ShareLinkRepository links) {
		this.links = links;
	}

	@EventListener
	void onTeacherDeactivated(TeacherDeactivated event) {
		links.deleteByTeacher(event.teacherId());
	}
}
