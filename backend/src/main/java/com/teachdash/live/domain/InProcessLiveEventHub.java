package com.teachdash.live.domain;

import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.Queue;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.context.SmartLifecycle;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.session.SessionRepository;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import com.teachdash.accounts.domain.User;
import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.live.persistence.LiveSessionRepository;
import com.teachdash.live.persistence.LiveSessionRepository.SessionRow;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;

/**
 * Streams of one process: a map of session id to open streams. Writes to a client run on virtual threads, one at a
 * time per stream, so a stalled client holds only its own thread. As a {@link SmartLifecycle} with the default phase
 * it stops before the web server's graceful shutdown, so open streams do not hold the shutdown wait.
 */
@Component
class InProcessLiveEventHub implements LiveEventHub, SmartLifecycle {

	private static final Logger log = LoggerFactory.getLogger(InProcessLiveEventHub.class);

	private final LiveSessionProperties properties;

	private final UserRepository users;

	private final SessionRepository<?> httpSessions;

	private final LiveSessionRepository liveSessions;

	private final Clock clock;

	private volatile ThreadPoolTaskScheduler scheduler;

	private static final int MAX_QUEUED_PER_STREAM = 64;

	private volatile ExecutorService writers;

	private final Semaphore tickChecks = new Semaphore(4);

	private final Map<UUID, Slots> slots = new ConcurrentHashMap<>();

	private final Map<UUID, List<Stream>> streams = new ConcurrentHashMap<>();

	private final Map<UUID, LastSent> lastSent = new ConcurrentHashMap<>();

	private final AtomicBoolean stopped = new AtomicBoolean();

	InProcessLiveEventHub(
			LiveSessionProperties properties,
			UserRepository users,
			SessionRepository<?> httpSessions,
			LiveSessionRepository liveSessions,
			Clock clock) {
		this.properties = properties;
		this.users = users;
		this.httpSessions = httpSessions;
		this.liveSessions = liveSessions;
		this.clock = clock;
	}

	/** Also runs again after a stop, because Spring's test context cache pauses and restarts idle contexts. */
	@Override
	@PostConstruct
	public void start() {
		ThreadPoolTaskScheduler next = new ThreadPoolTaskScheduler();
		next.setThreadNamePrefix("live-event-hub-");
		next.setPoolSize(4);
		next.setRemoveOnCancelPolicy(true);
		next.initialize();
		writers = Executors.newVirtualThreadPerTaskExecutor();
		scheduler = next;
		stopped.set(false);
		next.scheduleWithFixedDelay(this::tick, properties.heartbeat());
	}

	@Override
	public boolean isRunning() {
		return !stopped.get();
	}

	/** Completes every open stream with nothing more: the session is not ended, clients reconnect. */
	@Override
	public void stop() {
		if (!stopped.compareAndSet(false, true)) {
			return;
		}
		scheduler.shutdown();
		writers.shutdownNow();
		for (List<Stream> open : List.copyOf(streams.values())) {
			for (Stream stream : open) {
				close(stream, CloseReason.HUB_STOPPED);
			}
		}
		log.info("Live event hub stopped");
	}

	@PreDestroy
	void destroy() {
		stop();
	}

	@Override
	public SseEmitter open(StreamRequest request) {
		reserve(request.userId());
		Stream stream = null;
		try {
			SseEmitter emitter = new SseEmitter(properties.maxDuration().plus(properties.heartbeat()).toMillis());
			stream = new Stream(request, emitter);
			Stream opened = stream;
			emitter.onTimeout(() -> {
				opened.timedOut = true;
				emitter.complete();
			});
			emitter.onCompletion(() -> release(opened, opened.timedOut ? CloseReason.TIMEOUT : CloseReason.COMPLETED));
			emitter.onError(error -> release(opened, CloseReason.ERROR));
			// Queued before registration so no event can be queued ahead of the first state.
			opened.queue.add(() -> sendFirstState(opened));
			streams.compute(request.sessionId(), (id, open) -> {
				List<Stream> list = open == null ? new CopyOnWriteArrayList<>() : open;
				list.add(opened);
				return list;
			});
			if (opened.released.get()) {
				removeEntry(opened);
			}
			drain(opened);
			if (stopped.get()) {
				close(opened, CloseReason.HUB_STOPPED);
			}
			log.info("Live stream opened for session {}, user {}", request.sessionId(), request.userId());
			return emitter;
		}
		catch (RuntimeException e) {
			if (stream != null) {
				release(stream, CloseReason.OPEN_FAILED);
			}
			else {
				unreserve(request.userId());
			}
			throw new IllegalStateException("The live stream could not be opened", e);
		}
	}

	@Override
	public void publish(UUID sessionId, Audience audience, String type, Object payload) {
		for (Stream stream : streams.getOrDefault(sessionId, List.of())) {
			if (audience == Audience.ALL || !stream.request.student()) {
				submit(stream, () -> write(stream, SseEmitter.event()
						.name(type)
						.data(payload, MediaType.APPLICATION_JSON)));
			}
		}
	}

	@Override
	public void answerSaved(UUID studentId, UUID lessonId, UUID itemId) {
		scheduler.execute(() -> {
			try {
				Instant cutoff = clock.instant().minus(properties.maxDuration());
				liveSessions.findActiveSessionIdForParticipant(studentId, lessonId, cutoff)
						.ifPresent(sessionId -> publish(sessionId, Audience.TEACHERS, "answer-saved",
								new LiveAnswerSaved(studentId, itemId)));
			}
			catch (Exception e) {
				log.warn("Live answer event failed for lesson {}: {}", lessonId, e.getClass().getSimpleName());
			}
		});
	}

	@Override
	public void stateChanged(UUID sessionId) {
		scheduler.execute(() -> {
			try {
				LastSent last = lastSentOfOpen(sessionId);
				if (last == null) {
					return;
				}
				LiveFollowState state;
				synchronized (last) {
					state = readState(sessionId);
					if (state.equals(last.state)) {
						return;
					}
					last.state = state;
					publishStateChanged(sessionId, state);
				}
			}
			catch (Exception e) {
				log.warn("Live state event failed for session {}: {}", sessionId, e.getClass().getSimpleName());
			}
		});
	}

	/**
	 * Skips a stream whose first state is not read yet: that read follows this one under the same monitor, so it
	 * returns this value or a newer one, and a state-changed with the older value would only follow it.
	 */
	private void publishStateChanged(UUID sessionId, LiveFollowState state) {
		for (Stream stream : streams.getOrDefault(sessionId, List.of())) {
			if (stream.firstStateRead) {
				submit(stream, () -> write(stream, SseEmitter.event()
						.name("state-changed")
						.data(state, MediaType.APPLICATION_JSON)));
			}
		}
	}

	/** The last sent state of a session, created only while it has an open stream; null otherwise. */
	private LastSent lastSentOfOpen(UUID sessionId) {
		LastSent[] result = { null };
		streams.computeIfPresent(sessionId, (id, open) -> {
			result[0] = lastSent.computeIfAbsent(id, key -> new LastSent());
			return open;
		});
		return result[0];
	}

	@Override
	public void lessonContentDeleted(UUID lessonId) {
		scheduler.execute(() -> {
			try {
				Instant cutoff = clock.instant().minus(properties.maxDuration());
				liveSessions.findActiveSessionIdsForLesson(lessonId, cutoff).forEach(this::stateChanged);
			}
			catch (Exception e) {
				log.warn("Live content-deleted event failed for lesson {}: {}", lessonId, e.getClass().getSimpleName());
			}
		});
	}

	private LiveFollowState readState(UUID sessionId) {
		return liveSessions.findState(sessionId)
				.map(row -> new LiveFollowState(row.partId(), row.itemId()))
				.orElse(new LiveFollowState(null, null));
	}

	/** Runs on the stream's own queue: reads the stored state and writes the first event. */
	private void sendFirstState(Stream stream) {
		StreamRequest request = stream.request;
		LastSent last = lastSentOfOpen(request.sessionId());
		if (last == null) {
			return;
		}
		LiveFollowState state;
		synchronized (last) {
			try {
				state = readState(request.sessionId());
			}
			catch (RuntimeException e) {
				log.warn("Live first state failed for session {}: {}", request.sessionId(),
						e.getClass().getSimpleName());
				state = null;
			}
			if (state != null) {
				if (last.state == null) {
					last.state = state;
				}
				stream.firstStateRead = true;
			}
		}
		if (state == null) {
			close(stream, CloseReason.FIRST_STATE_FAILED);
			return;
		}
		write(stream, SseEmitter.event()
				.name("state")
				.data(new LiveState(request.sessionId(), request.lessonId(), null, state.partId(), state.itemId()),
						MediaType.APPLICATION_JSON));
	}

	@Override
	public void sessionEnded(UUID sessionId, Instant endedAt) {
		List<Stream> open = streams.getOrDefault(sessionId, List.of());
		log.info("Live session {} ended, {} streams", sessionId, open.size());
		for (Stream stream : open) {
			submit(stream, () -> sendEnded(stream, endedAt));
		}
	}

	private void reserve(UUID userId) {
		boolean[] reserved = { false };
		slots.compute(userId, (id, current) -> {
			Slots next = current == null ? new Slots() : current;
			if (next.count < properties.maxStreamsPerUser()) {
				next.count++;
				reserved[0] = true;
			}
			return next;
		});
		if (!reserved[0]) {
			log.info("Live stream refused for user {}: too many open streams", userId);
			throw ApiException.rateLimited(properties.heartbeat().toSeconds());
		}
	}

	@Override
	public int openStreams(UUID userId) {
		Slots current = slots.get(userId);
		return current == null ? 0 : current.count;
	}

	private void unreserve(UUID userId) {
		slots.compute(userId, (id, current) -> {
			if (current == null || current.count <= 1) {
				return null;
			}
			current.count--;
			return current;
		});
	}

	/** Frees the slot and the map entry once, whichever callback comes first. */
	private void release(Stream stream, CloseReason reason) {
		if (!stream.released.compareAndSet(false, true)) {
			return;
		}
		unreserve(stream.request.userId());
		removeEntry(stream);
		log.info("Live stream closed for session {}, user {}, reason {}", stream.request.sessionId(),
				stream.request.userId(), reason);
	}

	private void removeEntry(Stream stream) {
		streams.computeIfPresent(stream.request.sessionId(), (id, open) -> {
			open.remove(stream);
			if (open.isEmpty()) {
				lastSent.remove(id);
				return null;
			}
			return open;
		});
	}

	/** Queues a task for the stream; tasks of one stream run one at a time, in order, on a virtual thread. */
	private void submit(Stream stream, Runnable task) {
		if (stream.queue.size() >= MAX_QUEUED_PER_STREAM) {
			log.warn("Live stream for session {} is too slow, dropped", stream.request.sessionId());
			stream.queue.clear();
			release(stream, CloseReason.QUEUE_OVERFLOW);
			Thread.startVirtualThread(() -> close(stream, CloseReason.QUEUE_OVERFLOW));
			return;
		}
		stream.queue.add(task);
		drain(stream);
	}

	private void drain(Stream stream) {
		while (!stream.queue.isEmpty() && stream.draining.compareAndSet(false, true)) {
			try {
				writers.execute(() -> run(stream));
			}
			catch (RuntimeException e) {
				stream.draining.set(false);
				return;
			}
			return;
		}
	}

	private void run(Stream stream) {
		try {
			Runnable task;
			while ((task = stream.queue.poll()) != null) {
				try {
					task.run();
				}
				catch (Exception e) {
					log.warn("Live stream task failed for session {}: {}", stream.request.sessionId(),
							e.getClass().getSimpleName());
				}
			}
		}
		finally {
			stream.draining.set(false);
			if (!stream.queue.isEmpty()) {
				drain(stream);
			}
		}
	}

	/** Writes the ended event at most once per stream, then closes it. */
	private void sendEnded(Stream stream, Instant endedAt) {
		if (stream.ended.compareAndSet(false, true)) {
			write(stream, SseEmitter.event()
					.name("ended")
					.data(new LiveEnded(stream.request.sessionId(), endedAt), MediaType.APPLICATION_JSON));
		}
		close(stream, CloseReason.SESSION_ENDED);
	}

	/** Writes one event; a failed write drops the stream and completes it, whatever the exception. */
	private boolean write(Stream stream, SseEmitter.SseEventBuilder event) {
		try {
			stream.emitter.send(event);
			return true;
		}
		catch (Exception e) {
			close(stream, CloseReason.WRITE_FAILED);
			return false;
		}
	}

	private void close(Stream stream, CloseReason reason) {
		release(stream, reason);
		try {
			stream.emitter.complete();
		}
		catch (Exception e) {
			log.debug("Completing a live stream failed: {}", e.getClass().getSimpleName());
		}
	}

	private void tick() {
		for (List<Stream> open : streams.values()) {
			for (Stream stream : open) {
				if (stream.ticking.compareAndSet(false, true)) {
					submit(stream, () -> {
						try {
							tick(stream);
						}
						finally {
							stream.ticking.set(false);
						}
					});
				}
			}
		}
	}

	/** Checks the stream under the permit, then writes the outcome outside it, so a stalled client holds no permit. */
	private void tick(Stream stream) {
		if (!write(stream, SseEmitter.event().comment("keepalive"))) {
			return;
		}
		Decision decision;
		tickChecks.acquireUninterruptibly();
		try {
			decision = check(stream);
		}
		finally {
			tickChecks.release();
		}
		switch (decision) {
			case Ended ended -> sendEnded(stream, ended.endedAt());
			case Close close -> close(stream, CloseReason.TICK_REVOKED);
			case Keep keep -> {
			}
		}
	}

	private Decision check(Stream stream) {
		StreamRequest request = stream.request;
		User user = users.findById(request.userId()).orElse(null);
		if (user == null || !user.isActive() || user.getSessionVersion() != request.sessionVersion()
				|| httpSessions.findById(request.httpSessionId()) == null) {
			return new Close();
		}
		Instant now = clock.instant();
		SessionRow session = liveSessions.findById(request.sessionId()).orElse(null);
		Instant endedAt = session == null ? now : endedAt(session, now);
		if (endedAt != null) {
			return new Ended(endedAt);
		}
		if (request.student() && !liveSessions.isParticipant(request.sessionId(), request.userId())) {
			return new Close();
		}
		return new Keep();
	}

	/** The end time of an ended or expired session, or null while it is running. */
	private Instant endedAt(SessionRow session, Instant now) {
		if (session.endedAt() != null) {
			return session.endedAt();
		}
		Instant expiresAt = session.startedAt().plus(properties.maxDuration());
		return expiresAt.isAfter(now) ? null : expiresAt;
	}

	private sealed interface Decision permits Keep, Ended, Close {
	}

	private record Keep() implements Decision {
	}

	private record Ended(
			Instant endedAt) implements Decision {
	}

	private record Close() implements Decision {
	}

	/** Why a stream was released, logged once per stream. */
	private enum CloseReason {
		SESSION_ENDED, TICK_REVOKED, WRITE_FAILED, QUEUE_OVERFLOW, HUB_STOPPED, OPEN_FAILED, FIRST_STATE_FAILED,
		TIMEOUT, COMPLETED, ERROR
	}

	/** The state last sent to a session; its monitor serializes the reads and sends of that session. */
	private static final class LastSent {

		LiveFollowState state;
	}

	private static final class Slots {

		int count;
	}

	private static final class Stream {

		final StreamRequest request;

		final SseEmitter emitter;

		final AtomicBoolean released = new AtomicBoolean();

		final Queue<Runnable> queue = new ConcurrentLinkedQueue<>();

		final AtomicBoolean draining = new AtomicBoolean();

		/** Set under the monitor of the session's last sent state, when the first state is read. */
		volatile boolean firstStateRead;

		final AtomicBoolean ended = new AtomicBoolean();

		volatile boolean timedOut;

		/** Set while a check of this stream runs, so a stalled client is not checked twice at once. */
		final AtomicBoolean ticking = new AtomicBoolean();

		Stream(StreamRequest request, SseEmitter emitter) {
			this.request = request;
			this.emitter = emitter;
		}
	}
}
