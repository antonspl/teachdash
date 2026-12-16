package com.teachdash.mail.domain;

public enum MailLocale {

	EN,
	RU;

	public String code() {
		return name().toLowerCase(java.util.Locale.ROOT);
	}

	// STUB: pass 2 maps "ru" (trimmed, any case) to RU and everything else to EN
	public static MailLocale of(String nativeLanguage) {
		return EN;
	}
}
