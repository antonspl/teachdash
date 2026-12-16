package com.teachdash.jobs.support;

import java.util.ArrayList;
import java.util.List;

import org.slf4j.LoggerFactory;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.classic.spi.ThrowableProxyUtil;
import ch.qos.logback.core.read.ListAppender;

/** Captures the log events of the whole application while open. */
public final class JobLogCapture implements AutoCloseable {

	private final Logger root = (Logger) LoggerFactory.getLogger(org.slf4j.Logger.ROOT_LOGGER_NAME);
	private final ListAppender<ILoggingEvent> appender = new ListAppender<>();

	public JobLogCapture() {
		appender.start();
		root.addAppender(appender);
	}

	/** One entry per event: the formatted message, then the stack trace when there is one. */
	public List<String> lines() {
		List<String> lines = new ArrayList<>();
		for (ILoggingEvent event : List.copyOf(appender.list)) {
			StringBuilder line = new StringBuilder(event.getFormattedMessage());
			if (event.getThrowableProxy() != null) {
				line.append('\n').append(ThrowableProxyUtil.asString(event.getThrowableProxy()));
			}
			lines.add(line.toString());
		}
		return lines;
	}

	/** The lines of the events logged by a class whose name ends with the suffix. */
	public List<String> linesOf(String loggerNameSuffix) {
		List<String> lines = new ArrayList<>();
		for (ILoggingEvent event : List.copyOf(appender.list)) {
			if (event.getLoggerName().endsWith(loggerNameSuffix)) {
				lines.add(event.getFormattedMessage());
			}
		}
		return lines;
	}

	public String text() {
		return String.join("\n", lines());
	}

	@Override
	public void close() {
		root.detachAppender(appender);
		appender.stop();
	}
}
