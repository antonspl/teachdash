package com.teachdash.mail.domain;

public enum MailLocale {

	EN,
	RU;

	public String code() {
		return name().toLowerCase(java.util.Locale.ROOT);
	}

	public static MailLocale of(String nativeLanguage) {
		if (nativeLanguage != null && "ru".equalsIgnoreCase(nativeLanguage.trim())) {
			return RU;
		}
		return EN;
	}
}
