package com.teachdash.common.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class HttpUrlValidator implements ConstraintValidator<HttpUrl, String> {

	private static final int MAX_PORT = 65535;

	@Override
	public boolean isValid(String url, ConstraintValidatorContext context) {
		if (url == null || url.isBlank()) {
			return true;
		}
		if (hasForbiddenCharacter(url)) {
			return false;
		}
		int authorityStart;
		if (startsWithIgnoreCase(url, "http://")) {
			authorityStart = "http://".length();
		}
		else if (startsWithIgnoreCase(url, "https://")) {
			authorityStart = "https://".length();
		}
		else {
			return false;
		}
		int authorityEnd = authorityStart;
		while (authorityEnd < url.length() && "/?#".indexOf(url.charAt(authorityEnd)) < 0) {
			authorityEnd++;
		}
		String authority = url.substring(authorityStart, authorityEnd);
		if (authority.indexOf('@') >= 0) {
			return false;
		}
		int colon = authority.indexOf(':');
		String host = colon < 0 ? authority : authority.substring(0, colon);
		if (host.isEmpty()) {
			return false;
		}
		return colon < 0 || isValidPort(authority.substring(colon + 1));
	}

	/** Whitespace, control, format or backslash character anywhere in the url. */
	public static boolean hasForbiddenCharacter(String url) {
		return url.codePoints().anyMatch(HttpUrlValidator::isForbidden);
	}

	private static boolean isForbidden(int codePoint) {
		if (codePoint == '\\' || Character.isWhitespace(codePoint) || Character.isSpaceChar(codePoint)) {
			return true;
		}
		int type = Character.getType(codePoint);
		return type == Character.CONTROL || type == Character.FORMAT;
	}

	private static boolean startsWithIgnoreCase(String text, String prefix) {
		return text.regionMatches(true, 0, prefix, 0, prefix.length()) && asciiPrefix(text, prefix.length());
	}

	// regionMatches(ignoreCase) folds non-ASCII letters such as U+017F to "s"; require ASCII.
	private static boolean asciiPrefix(String text, int length) {
		for (int i = 0; i < length; i++) {
			if (text.charAt(i) > 0x7F) {
				return false;
			}
		}
		return true;
	}

	private static boolean isValidPort(String port) {
		if (port.isEmpty() || port.length() > 5 || port.charAt(0) == '0') {
			return false;
		}
		int value = 0;
		for (int i = 0; i < port.length(); i++) {
			char c = port.charAt(i);
			if (c < '0' || c > '9') {
				return false;
			}
			value = value * 10 + (c - '0');
		}
		return value <= MAX_PORT;
	}
}
