package com.teachdash.common.search;

import java.util.Locale;

import com.teachdash.common.validation.Normalize;

/** Builds the bound pattern for a "contains" search; the SQL side says {@code escape '\'}. */
public final class LikePattern {

	private LikePattern() {
	}

	/** Escapes {@code \}, then {@code %}, then {@code _} and wraps the term with {@code %}. */
	public static String contains(String term) {
		String escaped = term
				.replace("\\", "\\\\")
				.replace("%", "\\%")
				.replace("_", "\\_");
		return "%" + escaped + "%";
	}

	/** The pattern for a raw search text, or null when it is null or blank after trimming. */
	public static String forSearch(String text) {
		String term = Normalize.name(text);
		if (term == null || term.isEmpty()) {
			return null;
		}
		return contains(fold(term));
	}

	private static String fold(String term) {
		return term.toLowerCase(Locale.ROOT).replace('ё', 'е');
	}
}
