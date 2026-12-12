package com.teachdash.common.validation;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** A plain string scan of an http(s) url, with no java.net parsing, shared by the provider url parsers. */
public record UrlScan(
		String host,
		String path,
		String query) {

	public record Parameter(
			String name,
			String value) {
	}

	/** Empty when the url has a forbidden character, a scheme other than http(s), or userinfo or a port. */
	public static Optional<UrlScan> scan(String url) {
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
		return Optional.of(new UrlScan(host, path, query));
	}

	/** The raw query pairs, split on "&" only, empty pairs left out. */
	public List<Parameter> parameters() {
		List<Parameter> parameters = new ArrayList<>();
		if (query == null) {
			return parameters;
		}
		for (String pair : query.split("&", -1)) {
			if (pair.isEmpty()) {
				continue;
			}
			int eq = pair.indexOf('=');
			parameters.add(
					eq < 0 ? new Parameter(pair, "") : new Parameter(pair.substring(0, eq), pair.substring(eq + 1)));
		}
		return parameters;
	}

	/** The value of the parameter if it occurs exactly once, else null. */
	public String singleParameter(String name) {
		String found = null;
		for (Parameter parameter : parameters()) {
			if (parameter.name().equals(name)) {
				if (found != null) {
					return null;
				}
				found = parameter.value();
			}
		}
		return found;
	}

	/** The value of the first occurrence of the parameter, else null. */
	public String firstParameter(String name) {
		for (Parameter parameter : parameters()) {
			if (parameter.name().equals(name)) {
				return parameter.value();
			}
		}
		return null;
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
