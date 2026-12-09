package com.teachdash.common.search;

import java.util.List;

import com.teachdash.common.ApiException;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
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

	/**
	 * The pattern for a raw search text, or null when it is null or blank after trimming. Case and
	 * ё are folded in SQL, like the column, so Java and PostgreSQL cannot fold differently.
	 * Throws a 400 INVALID_FORMAT on {@code q} for a NUL or a lone surrogate, which Postgres cannot take.
	 */
	public static String forSearch(String text) {
		rejectUnstorable(text);
		String term = Normalize.name(text);
		if (term == null || term.isEmpty()) {
			return null;
		}
		return contains(term);
	}

	private static void rejectUnstorable(String text) {
		if (text == null) {
			return;
		}
		for (int i = 0; i < text.length(); i++) {
			char c = text.charAt(i);
			if (c == 0) {
				throw invalid();
			}
			if (Character.isHighSurrogate(c) && i + 1 < text.length() && Character.isLowSurrogate(text.charAt(i + 1))) {
				i++;
			}
			else if (Character.isSurrogate(c)) {
				throw invalid();
			}
		}
	}

	private static ApiException invalid() {
		return ApiException.fields(List.of(new FieldErrorDetail("q", FieldErrorCodes.INVALID_FORMAT)));
	}
}
