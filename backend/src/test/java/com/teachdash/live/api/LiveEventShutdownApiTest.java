package com.teachdash.live.api;

import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.Environment;

import com.teachdash.TeachdashApplication;
import com.teachdash.live.support.LiveEventApiTest;
import com.teachdash.live.support.SseStream;
import com.teachdash.live.support.SseStream.Event;
import com.teachdash.live.support.SseStream.Item;
import com.teachdash.support.TestClient;

class LiveEventShutdownApiTest extends LiveEventApiTest {

	private static final Duration SHUTDOWN_TIMEOUT = Duration.ofSeconds(20);

	@Autowired
	private Environment environment;

	@Test
	@DisplayName("[live-lesson/R6-S10] A shutdown completes the open streams at once")
	void aShutdownCompletesTheOpenStreamsAtOnce() {
		// given an application context of its own with an active session of teacher A with "Anna", an open teacher stream and an open stream of "Anna"
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID session = activeSession(english, anna);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		ConfigurableApplicationContext own = startOwnApplication();
		try {
			int ownPort = Integer.parseInt(own.getEnvironment().getProperty("local.server.port"));
			Duration ownHeartbeat = own.getEnvironment().getProperty("teachdash.live.heartbeat", Duration.class);
			Duration timeout = own.getEnvironment()
					.getProperty("spring.lifecycle.timeout-per-shutdown-phase", Duration.class, Duration.ofSeconds(30));
			SseStream teacherStream = SseStream.open(ownPort, teacherEvents(session), teacher.cookie("SESSION"),
					Map.of());
			SseStream annaStream = SseStream.open(ownPort, STUDENT_EVENTS, annaClient.cookie("SESSION"),
					Map.of());
			try (teacherStream; annaStream) {
				teacherStream.awaitEvent("state");
				annaStream.awaitEvent("state");

				// when the application context is closed
				long started = System.nanoTime();
				CompletableFuture<Duration> close = CompletableFuture.supplyAsync(() -> {
					own.close();
					return Duration.ofNanos(System.nanoTime() - started);
				});

				// then both streams are closed by the server with no further event within one heartbeat of the close starting
				for (SseStream stream : List.of(teacherStream, annaStream)) {
					Duration left = ownHeartbeat.minus(Duration.ofNanos(System.nanoTime() - started));
					List<Item> before = stream.awaitClosed(left.isNegative() ? Duration.ZERO : left);
					assertTrue(before.stream().noneMatch(Event.class::isInstance), before.toString());
				}
				Duration closeTook = close.orTimeout(timeout.toSeconds() * 2, TimeUnit.SECONDS).join();
				// and the close finishes in less than half of the shutdown timeout, so it did not wait for the streams
				assertTrue(closeTook.compareTo(timeout.dividedBy(2)) < 0, closeTook.toString());
			}
		}
		finally {
			own.close();
		}
	}

	/** The application again in this JVM on the same database, with graceful shutdown and a heartbeat of one second. */
	private ConfigurableApplicationContext startOwnApplication() {
		return new SpringApplicationBuilder(TeachdashApplication.class)
				.web(WebApplicationType.SERVLET)
				.properties(
						"server.port=0",
						"spring.main.banner-mode=off",
						"spring.datasource.url=" + environment.getProperty("spring.datasource.url"),
						"spring.datasource.username=" + environment.getProperty("spring.datasource.username"),
						"spring.datasource.password=" + environment.getProperty("spring.datasource.password"),
						"teachdash.media.dir=" + environment.getProperty("teachdash.media.dir"),
						"teachdash.media.cleanup.enabled=false",
						"APP_BASE_URL=" + environment.getProperty("APP_BASE_URL"),
						"teachdash.live.heartbeat=1s",
						"server.shutdown=graceful",
						"spring.lifecycle.timeout-per-shutdown-phase=" + SHUTDOWN_TIMEOUT.toSeconds() + "s")
				.run();
	}
}
