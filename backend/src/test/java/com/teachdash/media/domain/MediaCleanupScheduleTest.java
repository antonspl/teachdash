package com.teachdash.media.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.scheduling.config.CronTask;
import org.springframework.scheduling.config.ScheduledTask;
import org.springframework.scheduling.config.ScheduledTaskHolder;
import org.springframework.scheduling.support.ScheduledMethodRunnable;
import org.springframework.scheduling.support.SimpleTriggerContext;

import com.teachdash.media.support.MediaCleanupTestBase;

/** media-cleanup R1-S10 and R1-S12: the application is started again with other properties. */
class MediaCleanupScheduleTest extends MediaCleanupTestBase {

	private static final String GRACE = "teachdash.media.cleanup.grace";

	private static final String ENABLED = "teachdash.media.cleanup.enabled";

	private static final String CRON = "teachdash.media.cleanup.cron";

	/** A cleanup cron task: its expression and the next time it fires after midnight UTC (read in a non-UTC clock zone). */
	private record Registered(String expression, Instant next) {
	}

	private List<Registered> cleanupTasks(Map<String, String> properties) {
		try (ConfigurableApplicationContext app = startApplication(properties)) {
			Clock midnightUtcInTokyo = Clock.fixed(Instant.parse("2030-01-01T00:00:00Z"), ZoneId.of("Asia/Tokyo"));
			return app.getBeansOfType(ScheduledTaskHolder.class).values().stream()
					.flatMap(holder -> holder.getScheduledTasks().stream())
					.map(ScheduledTask::getTask)
					.filter(task -> task instanceof CronTask)
					.map(task -> (CronTask) task)
					.filter(task -> task.getRunnable() instanceof ScheduledMethodRunnable runnable
							&& runnable.getMethod().getDeclaringClass().getSimpleName().equals("MediaCleanupJob"))
					.map(task -> new Registered(
							task.getExpression(),
							task.getTrigger().nextExecution(new SimpleTriggerContext(midnightUtcInTokyo))))
					.toList();
		}
	}

	/** The failure of the start, or null when the application started. */
	private Throwable startFailure(Map<String, String> properties) {
		try (ConfigurableApplicationContext app = startApplication(properties)) {
			return null;
		}
		catch (RuntimeException e) {
			return e;
		}
	}

	private static String messages(Throwable failure) {
		StringBuilder text = new StringBuilder();
		for (Throwable current = failure; current != null; current = current.getCause()) {
			text.append(current.getMessage()).append('\n');
		}
		return text.toString();
	}

	@Test
	@DisplayName("[media-cleanup/R1-S10] The cleanup task is registered with the configured cron, or not at all when disabled")
	void theCleanupTaskIsRegisteredWithTheConfiguredCron() {
		// given the application started with no cleanup properties, then with enabled=false, then with the cron "0 30 4 * * *"
		// when the registered scheduled tasks are read
		List<Registered> defaults = cleanupTasks(Map.of());
		List<Registered> disabled = cleanupTasks(Map.of(ENABLED, "false"));
		List<Registered> custom = cleanupTasks(Map.of(CRON, "0 30 4 * * *"));

		// then with no properties one cron task is registered with "0 0 3 * * *" in the zone UTC (03:00 UTC, whatever the clock zone)
		assertEquals(1, defaults.size());
		assertEquals("0 0 3 * * *", defaults.get(0).expression());
		assertEquals(Instant.parse("2030-01-01T03:00:00Z"), defaults.get(0).next());
		// and with enabled=false no cleanup task is registered
		assertEquals(0, disabled.size());
		// and with the cron set the task has "0 30 4 * * *", still in UTC
		assertEquals(1, custom.size());
		assertEquals("0 30 4 * * *", custom.get(0).expression());
		assertEquals(Instant.parse("2030-01-01T04:30:00Z"), custom.get(0).next());
	}

	@Test
	@DisplayName("[media-cleanup/R1-S12] A grace below one day stops the application at startup")
	void aGraceBelowOneDayStopsTheApplication() {
		// given the grace "23h", and then "1d", each with the job enabled and with enabled=false
		// when the application starts
		Throwable lowEnabled = startFailure(Map.of(GRACE, "23h", ENABLED, "true"));
		Throwable lowDisabled = startFailure(Map.of(GRACE, "23h", ENABLED, "false"));
		Throwable okEnabled = startFailure(Map.of(GRACE, "1d", ENABLED, "true"));
		Throwable okDisabled = startFailure(Map.of(GRACE, "1d", ENABLED, "false"));

		// then with "23h" the start fails with a message naming the property and the minimum of 1 day, enabled or not
		assertNotNull(lowEnabled, "23h with the job enabled must not start");
		assertNotNull(lowDisabled, "23h with the job disabled must not start");
		for (Throwable failure : List.of(lowEnabled, lowDisabled)) {
			String text = messages(failure);
			assertTrue(text.contains(GRACE), text);
			assertTrue(text.matches("(?is).*(\\b1 ?days?\\b|\\b1d\\b|\\bP1D\\b|one day).*"), text);
		}
		// and with "1d" it starts
		assertNull(okEnabled);
		assertNull(okDisabled);
	}
}
