package com.teachdash.accounts.domain;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Whether APP_BASE_URL points at this machine; decides if the public reset endpoint may return a link (R18). */
@Component
public class LocalBaseUrl {

	private static final Set<String> LOOPBACK_HOSTS = Set.of("localhost", "127.0.0.1", "[::1]");

	private final boolean local;

	LocalBaseUrl(@Value("${APP_BASE_URL}") String baseUrl) {
		this.local = isLocal(baseUrl);
	}

	public boolean isLocal() {
		return local;
	}

	/** Exact host match on the parsed URL; a parse error or a missing host is not local. */
	public static boolean isLocal(String baseUrl) {
		if (baseUrl == null) {
			return false;
		}
		try {
			String host = new URI(baseUrl.trim()).getHost();
			return host != null && LOOPBACK_HOSTS.contains(host.toLowerCase(Locale.ROOT));
		}
		catch (URISyntaxException e) {
			return false;
		}
	}
}
