package com.teachdash.items.domain;

import com.teachdash.items.domain.normalise.CourseNormalisation;

/** Text rules shared by the answerable types that read a string answer. */
public final class AnswerText {

	private AnswerText() {
	}

	/** Whitespace of an answer: {@code isWhitespace} or {@code isSpaceChar}, so U+00A0, U+2007 and U+202F count. */
	public static boolean isWhitespace(char c) {
		return Character.isWhitespace(c) || Character.isSpaceChar(c);
	}

	public static boolean isBlank(String text) {
		return strip(text).isEmpty();
	}

	public static String strip(String text) {
		int start = 0;
		int end = text.length();
		while (start < end && isWhitespace(text.charAt(start))) {
			start++;
		}
		while (end > start && isWhitespace(text.charAt(end - 1))) {
			end--;
		}
		return text.substring(start, end);
	}

	/** Whether the text holds a NUL or a lone surrogate, which the database cannot store. */
	public static boolean hasForbiddenCharacter(String text) {
		for (int i = 0; i < text.length(); i++) {
			char c = text.charAt(i);
			if (c == 0) {
				return true;
			}
			if (Character.isHighSurrogate(c) && i + 1 < text.length() && Character.isLowSurrogate(text.charAt(i + 1))) {
				i++;
			}
			else if (Character.isSurrogate(c)) {
				return true;
			}
		}
		return false;
	}

	/** Whether two answers are equal once the course normalisation is applied to both. */
	public static boolean sameNormalised(CourseNormalisation normalisation, String expected, String given) {
		return normalisation.normalise(expected).equals(normalisation.normalise(given));
	}
}
