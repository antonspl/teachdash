package com.teachdash.items.domain.video;

import java.util.Optional;
import java.util.Set;

import com.teachdash.common.validation.HttpUrlValidator;

/** Reads the video id and start time of one YouTube video url (design D3 and D4). A string scan, no network. */
public final class YoutubeUrlParser {

	public record Match(String videoId, Integer startSeconds) {
	}

	private static final int ID_LENGTH = 11;
	private static final int MAX_GROUP_DIGITS = 6;
	private static final long MAX_START_SECONDS = 359_999;
	private static final Set<String> RESERVED_IDS = Set.of("videoseries", "live_stream");
	private static final Set<String> WATCH_HOSTS = Set.of("youtube.com", "www.youtube.com", "m.youtube.com");
	private static final Set<String> NOCOOKIE_HOSTS = Set.of("youtube-nocookie.com", "www.youtube-nocookie.com");
	private static final String SHORT_HOST = "youtu.be";

	private YoutubeUrlParser() {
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
		if (host == null || host.indexOf('@') >= 0 || host.indexOf(':') >= 0) {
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

		String id;
		if (WATCH_HOSTS.contains(host)) {
			id = watchHostId(path, query);
		}
		else if (NOCOOKIE_HOSTS.contains(host)) {
			id = idAfterPrefix(path, "/embed/");
		}
		else if (SHORT_HOST.equals(host)) {
			id = idAfterPrefix(path, "/");
		}
		else {
			id = null;
		}
		if (!isValidId(id)) {
			return Optional.empty();
		}
		return Optional.of(new Match(id, startSeconds(query)));
	}

	private static String watchHostId(String path, String query) {
		if (path.equals("/watch")) {
			return singleParameter(query, "v");
		}
		for (String prefix : new String[] { "/shorts/", "/embed/", "/live/" }) {
			if (path.startsWith(prefix)) {
				return idAfterPrefix(path, prefix);
			}
		}
		return null;
	}

	private static String idAfterPrefix(String path, String prefix) {
		if (!path.startsWith(prefix)) {
			return null;
		}
		return path.substring(prefix.length());
	}

	private static boolean isValidId(String id) {
		if (id == null || id.length() != ID_LENGTH || RESERVED_IDS.contains(id)) {
			return false;
		}
		for (int i = 0; i < id.length(); i++) {
			char c = id.charAt(i);
			boolean ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_'
					|| c == '-';
			if (!ok) {
				return false;
			}
		}
		return true;
	}

	/** The value of the parameter if it occurs exactly once, else null. */
	private static String singleParameter(String query, String name) {
		if (query == null) {
			return null;
		}
		String found = null;
		for (String pair : query.split("&", -1)) {
			if (nameOf(pair).equals(name)) {
				if (found != null) {
					return null;
				}
				found = valueOf(pair);
			}
		}
		return found;
	}

	/** The value of the first occurrence of the parameter, else null. */
	private static String firstParameter(String query, String name) {
		if (query == null) {
			return null;
		}
		for (String pair : query.split("&", -1)) {
			if (nameOf(pair).equals(name)) {
				return valueOf(pair);
			}
		}
		return null;
	}

	private static String nameOf(String pair) {
		int eq = pair.indexOf('=');
		return eq < 0 ? pair : pair.substring(0, eq);
	}

	private static String valueOf(String pair) {
		int eq = pair.indexOf('=');
		return eq < 0 ? "" : pair.substring(eq + 1);
	}

	private static Integer startSeconds(String query) {
		Long start = parseStart(firstParameter(query, "start"));
		if (start == null) {
			start = parseStart(firstParameter(query, "t"));
		}
		return start == null ? null : Integer.valueOf(start.intValue());
	}

	/** Digits only, or h, m, s groups in this order; null when the value is ignored. */
	private static Long parseStart(String value) {
		if (value == null || value.isEmpty()) {
			return null;
		}
		long total = 0;
		int index = 0;
		boolean plain = true;
		for (int i = 0; i < value.length(); i++) {
			if (!isAsciiDigit(value.charAt(i))) {
				plain = false;
				break;
			}
		}
		if (plain) {
			Long seconds = group(value, 0, value.length());
			return seconds == null ? null : inRange(seconds);
		}
		int[] multipliers = { 3600, 60, 1 };
		char[] units = { 'h', 'm', 's' };
		for (int u = 0; u < units.length; u++) {
			int end = index;
			while (end < value.length() && isAsciiDigit(value.charAt(end))) {
				end++;
			}
			if (end > index && end < value.length() && value.charAt(end) == units[u]) {
				Long number = group(value, index, end);
				if (number == null) {
					return null;
				}
				total += number * multipliers[u];
				index = end + 1;
			}
		}
		if (index != value.length()) {
			return null;
		}
		return inRange(total);
	}

	private static Long group(String value, int from, int to) {
		if (to - from > MAX_GROUP_DIGITS) {
			return null;
		}
		long number = 0;
		for (int i = from; i < to; i++) {
			number = number * 10 + (value.charAt(i) - '0');
		}
		return number;
	}

	private static Long inRange(long seconds) {
		return seconds >= 1 && seconds <= MAX_START_SECONDS ? seconds : null;
	}

	private static boolean isAsciiDigit(char c) {
		return c >= '0' && c <= '9';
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
