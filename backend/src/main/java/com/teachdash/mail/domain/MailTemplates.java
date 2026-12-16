package com.teachdash.mail.domain;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.stereotype.Component;

/** Loads mail/&lt;template&gt;.&lt;lang&gt;.txt (first line the subject) and fills {name} placeholders in one pass. */
@Component
public class MailTemplates {

	public record Rendered(
			String subject,
			String body) {
	}

	private static final Pattern NAME = Pattern.compile("[A-Za-z0-9_-]+");
	private static final Pattern PLACEHOLDER = Pattern.compile("\\{([A-Za-z0-9_]+)}");

	private final Map<String, String> cache = new ConcurrentHashMap<>();

	public Rendered render(String template, MailLocale locale, Map<String, String> params) {
		if (template == null || !NAME.matcher(template).matches()) {
			throw new IllegalArgumentException("Unknown mail template");
		}
		Map<String, String> values = params == null ? Map.of() : params;
		String source = load(template, locale);
		int lineEnd = source.indexOf('\n');
		String subjectLine = lineEnd < 0 ? source : source.substring(0, lineEnd);
		String body = lineEnd < 0 ? "" : source.substring(lineEnd + 1);
		if (subjectLine.endsWith("\r")) {
			subjectLine = subjectLine.substring(0, subjectLine.length() - 1);
		}
		String subject = fill(subjectLine, values);
		if (subject.indexOf('\r') >= 0 || subject.indexOf('\n') >= 0) {
			throw new IllegalArgumentException("Mail subject must be one line");
		}
		return new Rendered(subject, fill(body, values));
	}

	private String load(String template, MailLocale locale) {
		String english = read(template, MailLocale.EN.code());
		if (english == null) {
			throw new IllegalArgumentException("Unknown mail template");
		}
		if (locale == MailLocale.EN) {
			return english;
		}
		String localized = read(template, locale.code());
		return localized != null ? localized : english;
	}

	private String read(String template, String language) {
		String path = "mail/" + template + "." + language + ".txt";
		String cached = cache.get(path);
		if (cached != null) {
			return cached;
		}
		try (InputStream in = MailTemplates.class.getClassLoader().getResourceAsStream(path)) {
			if (in == null) {
				return null;
			}
			String text = new String(in.readAllBytes(), StandardCharsets.UTF_8);
			cache.put(path, text);
			return text;
		}
		catch (IOException e) {
			throw new IllegalStateException("Cannot read a mail template", e);
		}
	}

	private static String fill(String text, Map<String, String> values) {
		Matcher matcher = PLACEHOLDER.matcher(text);
		StringBuilder result = new StringBuilder();
		while (matcher.find()) {
			String value = values.get(matcher.group(1));
			if (value == null) {
				throw new IllegalArgumentException("A mail template parameter is missing");
			}
			matcher.appendReplacement(result, Matcher.quoteReplacement(value));
		}
		matcher.appendTail(result);
		return result.toString();
	}
}
