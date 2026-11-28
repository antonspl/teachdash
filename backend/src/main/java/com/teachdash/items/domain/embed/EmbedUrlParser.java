package com.teachdash.items.domain.embed;

import java.util.Optional;
import java.util.Set;

import com.teachdash.common.validation.HttpUrlValidator;

public final class EmbedUrlParser {

	public record Match(String provider, String embedId) {
	}

	public static final String WORDWALL = "wordwall";
	public static final String LEARNINGAPPS = "learningapps";

	private static final Set<String> WORDWALL_HOSTS = Set.of("wordwall.net", "www.wordwall.net");
	private static final Set<String> LEARNINGAPPS_HOSTS = Set.of("learningapps.org", "www.learningapps.org");
	private static final String WORDWALL_PREFIX = "/embed/";
	private static final int WORDWALL_ID_LENGTH = 32;
	private static final int LEARNINGAPPS_MIN_ID_LENGTH = 4;
	private static final int LEARNINGAPPS_MAX_ID_LENGTH = 32;

	private EmbedUrlParser() {
	}

	public static Optional<Match> parse(String url) {
		if (url == null || HttpUrlValidator.hasForbiddenCharacter(url)) {
			return Optional.empty();
		}
		int authorityStart;
		if (startsWithAsciiIgnoreCase(url, "https://")) {
			authorityStart = "https://".length();
		}
		else if (startsWithAsciiIgnoreCase(url, "http://")) {
			authorityStart = "http://".length();
		}
		else {
			return Optional.empty();
		}
		int authorityEnd = authorityStart;
		while (authorityEnd < url.length() && "/?#".indexOf(url.charAt(authorityEnd)) < 0) {
			authorityEnd++;
		}
		String host = asciiLower(url.substring(authorityStart, authorityEnd));
		if (host.indexOf('@') >= 0 || host.indexOf(':') >= 0) {
			return Optional.empty();
		}
		String rest = url.substring(authorityEnd);
		int hash = rest.indexOf('#');
		if (hash >= 0) {
			rest = rest.substring(0, hash);
		}
		int questionMark = rest.indexOf('?');
		String path = questionMark < 0 ? rest : rest.substring(0, questionMark);
		String query = questionMark < 0 ? null : rest.substring(questionMark + 1);

		if (WORDWALL_HOSTS.contains(host)) {
			if (path.startsWith(WORDWALL_PREFIX) && isWordwallId(path.substring(WORDWALL_PREFIX.length()))) {
				return Optional.of(new Match(WORDWALL, path.substring(WORDWALL_PREFIX.length())));
			}
		}
		else if (LEARNINGAPPS_HOSTS.contains(host) && path.equals("/watch")) {
			String id = singleApp(query);
			if (isLearningAppsId(id)) {
				return Optional.of(new Match(LEARNINGAPPS, id));
			}
		}
		return Optional.empty();
	}

	/** The value of the parameter "app" if it occurs exactly once, else null. */
	private static String singleApp(String query) {
		if (query == null) {
			return null;
		}
		String found = null;
		for (String pair : query.split("&", -1)) {
			if (pair.isEmpty()) {
				continue;
			}
			int eq = pair.indexOf('=');
			String name = eq < 0 ? pair : pair.substring(0, eq);
			if (name.equals("app")) {
				if (found != null) {
					return null;
				}
				found = eq < 0 ? "" : pair.substring(eq + 1);
			}
		}
		return found;
	}

	private static boolean isWordwallId(String id) {
		if (id.length() != WORDWALL_ID_LENGTH) {
			return false;
		}
		for (int i = 0; i < id.length(); i++) {
			char c = id.charAt(i);
			if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) {
				return false;
			}
		}
		return true;
	}

	private static boolean isLearningAppsId(String id) {
		if (id == null || id.length() < LEARNINGAPPS_MIN_ID_LENGTH || id.length() > LEARNINGAPPS_MAX_ID_LENGTH) {
			return false;
		}
		for (int i = 0; i < id.length(); i++) {
			char c = id.charAt(i);
			if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9'))) {
				return false;
			}
		}
		return true;
	}

	private static boolean startsWithAsciiIgnoreCase(String text, String prefix) {
		if (text.length() < prefix.length()) {
			return false;
		}
		return prefix.equals(asciiLower(text.substring(0, prefix.length())));
	}

	/** Lower-cases ASCII letters only; non-ASCII characters are kept so they never match a host letter. */
	private static String asciiLower(String text) {
		StringBuilder lower = new StringBuilder(text.length());
		for (int i = 0; i < text.length(); i++) {
			char c = text.charAt(i);
			lower.append(c >= 'A' && c <= 'Z' ? (char) (c + 32) : c);
		}
		return lower.toString();
	}
}
