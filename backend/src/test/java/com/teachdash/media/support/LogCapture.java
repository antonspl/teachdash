package com.teachdash.media.support;

import java.util.List;

import org.slf4j.LoggerFactory;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.classic.spi.ThrowableProxyUtil;
import ch.qos.logback.core.read.ListAppender;

/** Captures the log events of the whole application while open. */
public final class LogCapture implements AutoCloseable {

	private final Logger root = (Logger) LoggerFactory.getLogger(org.slf4j.Logger.ROOT_LOGGER_NAME);
	private final ListAppender<ILoggingEvent> appender = new ListAppender<>();

	public LogCapture() {
		appender.start();
		root.addAppender(appender);
	}

	/** Messages and stack traces of all captured events. */
	public String text() {
		StringBuilder text = new StringBuilder();
		for (ILoggingEvent event : List.copyOf(appender.list)) {
			text.append(event.getFormattedMessage()).append('\n');
			if (event.getThrowableProxy() != null) {
				text.append(ThrowableProxyUtil.asString(event.getThrowableProxy())).append('\n');
			}
		}
		return text.toString();
	}

	/** The formatted messages of the info events logged by a class whose name ends with the suffix. */
	public List<String> infoMessages(String loggerNameSuffix) {
		return List.copyOf(appender.list).stream()
				.filter(event -> event.getLevel() == Level.INFO)
				.filter(event -> event.getLoggerName().endsWith(loggerNameSuffix))
				.map(ILoggingEvent::getFormattedMessage)
				.toList();
	}

	/** The formatted messages of the warn events logged by a class whose name ends with the suffix. */
	public List<String> warnMessages(String loggerNameSuffix) {
		return List.copyOf(appender.list).stream()
				.filter(event -> event.getLevel() == Level.WARN)
				.filter(event -> event.getLoggerName().endsWith(loggerNameSuffix))
				.map(ILoggingEvent::getFormattedMessage)
				.toList();
	}

	/** The formatted messages of the error events logged by a class whose name ends with the suffix. */
	public List<String> errorMessages(String loggerNameSuffix) {
		return List.copyOf(appender.list).stream()
				.filter(event -> event.getLevel() == Level.ERROR)
				.filter(event -> event.getLoggerName().endsWith(loggerNameSuffix))
				.map(ILoggingEvent::getFormattedMessage)
				.toList();
	}

	/** The formatted messages and stack traces of the error events logged by a class whose name ends with the suffix. */
	public String errorText(String loggerNameSuffix) {
		StringBuilder text = new StringBuilder();
		for (ILoggingEvent event : List.copyOf(appender.list)) {
			if (event.getLevel() != Level.ERROR || !event.getLoggerName().endsWith(loggerNameSuffix)) {
				continue;
			}
			text.append(event.getFormattedMessage()).append('\n');
			if (event.getThrowableProxy() != null) {
				text.append(ThrowableProxyUtil.asString(event.getThrowableProxy())).append('\n');
			}
		}
		return text.toString();
	}

	@Override
	public void close() {
		root.detachAppender(appender);
		appender.stop();
	}
}
