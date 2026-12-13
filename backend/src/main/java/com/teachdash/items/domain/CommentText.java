package com.teachdash.items.domain;

import com.teachdash.common.FieldErrorCodes;

/** The text rule of a teacher's free text (an answer comment, a homework instruction). */
public final class CommentText {

	public static final int MAX_LENGTH = 2000;

	private CommentText() {
	}

	/** The error code of the text, or null when it is acceptable. */
	public static String errorCode(String text) {
		if (AnswerText.isBlank(text)) {
			return FieldErrorCodes.REQUIRED;
		}
		if (text.length() > MAX_LENGTH) {
			return FieldErrorCodes.TOO_LONG;
		}
		if (AnswerText.hasForbiddenCharacter(text)) {
			return FieldErrorCodes.INVALID_FORMAT;
		}
		return null;
	}
}
