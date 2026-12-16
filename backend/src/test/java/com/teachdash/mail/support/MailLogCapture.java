package com.teachdash.mail.support;

import java.util.List;

import org.slf4j.LoggerFactory;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;

/** Captures the log events of the whole application while open, with their level. */
public final class MailLogCapture implements AutoCloseable {

	private final Logger root = (Logger) LoggerFactory.getLogger(org.slf4j.Logger.ROOT_LOGGER_NAME);
	private final ListAppender<ILoggingEvent> appender = new ListAppender<>();

	public MailLogCapture() {
		appender.start();
		root.addAppender(appender);
	}

	/** The formatted messages of the events of this level logged by a class whose name ends with the suffix. */
	public List<String> messages(Level level, String loggerNameSuffix) {
		return List.copyOf(appender.list).stream()
				.filter(event -> event.getLevel() == level)
				.filter(event -> event.getLoggerName().endsWith(loggerNameSuffix))
				.map(ILoggingEvent::getFormattedMessage)
				.toList();
	}

	/** The formatted messages of every event, at any level, logged by a class whose name ends with the suffix. */
	public List<String> allMessages(String loggerNameSuffix) {
		return List.copyOf(appender.list).stream()
				.filter(event -> event.getLoggerName().endsWith(loggerNameSuffix))
				.map(ILoggingEvent::getFormattedMessage)
				.toList();
	}

	/** The formatted messages of every event, at any level, from any logger. */
	public List<String> allMessages() {
		return allMessages("");
	}

	@Override
	public void close() {
		root.detachAppender(appender);
		appender.stop();
	}
}
