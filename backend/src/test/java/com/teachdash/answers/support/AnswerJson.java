package com.teachdash.answers.support;

/** Builds the JSON text of answer bodies by hand, so a lone surrogate or a NUL can be sent as an escape. */
public final class AnswerJson {

	private AnswerJson() {
	}

	/** A JSON string literal in which every character outside printable ASCII is a \\u escape. */
	public static String quote(String value) {
		StringBuilder json = new StringBuilder("\"");
		for (char c : value.toCharArray()) {
			if (c == '"' || c == '\\') {
				json.append('\\').append(c);
			}
			else if (c < 0x20 || c > 0x7e) {
				json.append(String.format("\\u%04x", (int) c));
			}
			else {
				json.append(c);
			}
		}
		return json.append('"').toString();
	}

	/** A JSON array of the given JSON texts. */
	public static String jsonArray(String... elements) {
		return "[" + String.join(", ", elements) + "]";
	}

	/** A JSON array of string literals, each given as the text itself. */
	public static String jsonStrings(String... values) {
		String[] quoted = new String[values.length];
		for (int i = 0; i < values.length; i++) {
			quoted[i] = quote(values[i]);
		}
		return jsonArray(quoted);
	}
}
