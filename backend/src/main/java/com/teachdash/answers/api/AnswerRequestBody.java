package com.teachdash.answers.api;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;

import com.teachdash.common.ApiException;

import jakarta.servlet.http.HttpServletRequest;

public final class AnswerRequestBody {

	private static final int MAX_BODY_BYTES = 64 * 1024;

	private AnswerRequestBody() {
	}

	/** Reads the body as text whatever its content type; reads at most one byte more than the limit, so a larger body is never buffered whole. */
	public static String read(HttpServletRequest request) {
		return read(request, MAX_BODY_BYTES);
	}

	/** Same as {@link #read(HttpServletRequest)} with the limit of the caller. */
	public static String read(HttpServletRequest request, int maxBytes) {
		try {
			byte[] body = request.getInputStream().readNBytes(maxBytes + 1);
			if (body.length > maxBytes) {
				throw ApiException.fileTooLarge(maxBytes);
			}
			return new String(body, StandardCharsets.UTF_8);
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
