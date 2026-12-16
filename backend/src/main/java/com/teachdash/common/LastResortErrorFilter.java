package com.teachdash.common;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

// Must run before the session filter, whose failure on commit would otherwise end the response.
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
class LastResortErrorFilter extends OncePerRequestFilter {

	private static final Logger log = LoggerFactory.getLogger(LastResortErrorFilter.class);

	// Describe the failed handler's body, not the error body.
	private static final Set<String> BODY_HEADERS = Set.of("content-length", "content-type", "content-encoding");

	@Override
	protected void doFilterInternal(
			HttpServletRequest request,
			HttpServletResponse response,
			FilterChain chain) throws ServletException, IOException {
		try {
			chain.doFilter(request, response);
		}
		catch (RuntimeException | ServletException e) {
			if (response.isCommitted()) {
				throw e;
			}
			log.error("Request failed before an error body was written", e);
			Map<String, List<String>> kept = headersToKeep(response);
			response.reset();
			kept.forEach((name, values) -> values.forEach(value -> response.addHeader(name, value)));
			ProblemJson.write(response, 500, "Internal Server Error", "INTERNAL_ERROR");
			// Unflushed, Tomcat can replace the body with its own error page.
			response.flushBuffer();
		}
	}

	// reset() would wipe the security headers and cookies written before this filter's chain failed.
	private static Map<String, List<String>> headersToKeep(HttpServletResponse response) {
		Map<String, List<String>> kept = new LinkedHashMap<>();
		for (String name : response.getHeaderNames()) {
			if (!BODY_HEADERS.contains(name.toLowerCase(Locale.ROOT))) {
				kept.put(name, List.copyOf(response.getHeaders(name)));
			}
		}
		return kept;
	}
}
