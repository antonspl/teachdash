package com.teachdash.items.domain;

public enum AnswerResult {

	CORRECT("correct"),
	WRONG("wrong"),
	UNCHECKED("unchecked");

	private final String code;

	AnswerResult(String code) {
		this.code = code;
	}

	public String code() {
		return code;
	}
}
