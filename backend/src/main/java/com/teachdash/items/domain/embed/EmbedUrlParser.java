package com.teachdash.items.domain.embed;

import java.util.Optional;
import java.util.Set;

import com.teachdash.common.validation.UrlScan;

public final class EmbedUrlParser {

	public record Match(
			String provider,
			String embedId) {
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
		Optional<UrlScan> scanned = UrlScan.scan(url);
		if (scanned.isEmpty()) {
			return Optional.empty();
		}
		UrlScan scan = scanned.get();
		String host = scan.host();
		String path = scan.path();

		if (WORDWALL_HOSTS.contains(host)) {
			String id = idAfterLanguage(path);
			if (id != null && isWordwallId(id)) {
				return Optional.of(new Match(WORDWALL, id));
			}
		}
		else if (LEARNINGAPPS_HOSTS.contains(host) && path.equals("/watch")) {
			String id = scan.singleParameter("app");
			if (isLearningAppsId(id)) {
				return Optional.of(new Match(LEARNINGAPPS, id));
			}
		}
		return Optional.empty();
	}

	/** The text after "/embed/", with at most one lower-case language segment such as "/ru" or "/pt-br" before it. */
	private static String idAfterLanguage(String path) {
		if (path.startsWith(WORDWALL_PREFIX)) {
			return path.substring(WORDWALL_PREFIX.length());
		}
		int slash = path.indexOf('/', 1);
		if (slash < 0 || !path.startsWith("/") || !isLanguage(path.substring(1, slash))) {
			return null;
		}
		String rest = path.substring(slash);
		return rest.startsWith(WORDWALL_PREFIX) ? rest.substring(WORDWALL_PREFIX.length()) : null;
	}

	private static boolean isLanguage(String segment) {
		if (segment.length() == 2) {
			return isLowerLetters(segment);
		}
		return segment.length() == 5 && segment.charAt(2) == '-' && isLowerLetters(segment.substring(0, 2))
				&& isLowerLetters(segment.substring(3));
	}

	private static boolean isLowerLetters(String text) {
		for (int i = 0; i < text.length(); i++) {
			char c = text.charAt(i);
			if (c < 'a' || c > 'z') {
				return false;
			}
		}
		return true;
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
}
