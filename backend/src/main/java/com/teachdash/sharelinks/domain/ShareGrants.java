package com.teachdash.sharelinks.domain;

import java.util.ArrayList;
import java.util.List;

import jakarta.servlet.http.HttpSession;

/** The token hashes a session has previewed, oldest first; the media read checks them against live links. */
public final class ShareGrants {

	public static final String SESSION_ATTRIBUTE = "shareGrants";

	static final int MAX_GRANTS = 20;

	private ShareGrants() {
	}

	/** Adds the hash as the newest grant, moving it when present and dropping the oldest beyond the limit. */
	public static void add(HttpSession session, String tokenHash) {
		List<String> hashes = new ArrayList<>(read(session));
		hashes.remove(tokenHash);
		hashes.add(tokenHash);
		while (hashes.size() > MAX_GRANTS) {
			hashes.remove(0);
		}
		// A new list is set so that the session store sees the change.
		session.setAttribute(SESSION_ATTRIBUTE, hashes);
	}

	public static List<String> read(HttpSession session) {
		if (session == null || !(session.getAttribute(SESSION_ATTRIBUTE) instanceof List<?> stored)) {
			return List.of();
		}
		return stored.stream().filter(String.class::isInstance).map(String.class::cast).toList();
	}
}
