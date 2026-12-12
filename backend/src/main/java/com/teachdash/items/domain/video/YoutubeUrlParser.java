package com.teachdash.items.domain.video;

import java.util.Optional;
import java.util.Set;

import com.teachdash.common.validation.UrlScan;

public final class YoutubeUrlParser {

	public record Match(
			String videoId,
			Integer startSeconds) {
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
		Optional<UrlScan> scanned = UrlScan.scan(url);
		if (scanned.isEmpty()) {
			return Optional.empty();
		}
		UrlScan scan = scanned.get();
		String host = scan.host();
		String path = scan.path();

		String id;
		if (WATCH_HOSTS.contains(host)) {
			id = watchHostId(scan);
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
		return Optional.of(new Match(id, startSeconds(scan)));
	}

	private static String watchHostId(UrlScan scan) {
		String path = scan.path();
		if (path.equals("/watch")) {
			return scan.singleParameter("v");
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

	private static Integer startSeconds(UrlScan scan) {
		Long start = parseStart(scan.firstParameter("start"));
		if (start == null) {
			start = parseStart(scan.firstParameter("t"));
		}
		return start == null ? null : Integer.valueOf(start.intValue());
	}

	/** Digits only, or h, m, s groups in this order; null when the value is ignored. */
	private static Long parseStart(String value) {
		if (value == null || value.isEmpty()) {
			return null;
		}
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
		long total = 0;
		int index = 0;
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
}
