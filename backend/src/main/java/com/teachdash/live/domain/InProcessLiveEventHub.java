package com.teachdash.live.domain;

import java.io.IOException;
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
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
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
 * time per stream, so a stalled client holds only its own thread.
 */
@Component
class InProcessLiveEventHub implements LiveEventHub {

	private static final Logger log = LoggerFactory.getLogger(InProcessLiveEventHub.class);

	private final LiveSessionProperties properties;

	private final UserRepository users;

	private final SessionRepository<?> httpSessions;

	private final LiveSessionRepository liveSessions;

	private final Clock clock;

	private final ThreadPoolTaskScheduler scheduler = new ThreadPoolTaskScheduler();

	private static final int MAX_QUEUED_PER_STREAM = 64;

	private final ExecutorService writers = Executors.newVirtualThreadPerTaskExecutor();

	private final Semaphore tickChecks = new Semaphore(4);

	private final Map<UUID, Slots> slots = new ConcurrentHashMap<>();

	private final Map<UUID, List<Stream>> streams = new ConcurrentHashMap<>();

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
		scheduler.setThreadNamePrefix("live-event-hub-");
		scheduler.setPoolSize(4);
		scheduler.setRemoveOnCancelPolicy(true);
	}

	@PostConstruct
	void start() {
		scheduler.initialize();
		scheduler.scheduleWithFixedDelay(this::tick, properties.heartbeat());
	}

	@PreDestroy
	void stop() {
		scheduler.shutdown();
		writers.shutdownNow();
	}

	@Override
	public SseEmitter open(StreamRequest request) {
		reserve(request.userId());
		Stream stream = null;
		try {
			SseEmitter emitter = new SseEmitter(properties.maxDuration().plus(properties.heartbeat()).toMillis());
			stream = new Stream(request, emitter);
			Stream opened = stream;
			emitter.onTimeout(emitter::complete);
			emitter.onCompletion(() -> release(opened));
			emitter.onError(error -> release(opened));
			emitter.send(SseEmitter.event()
					.name("state")
					.data(new LiveState(request.sessionId(), request.lessonId(), null), MediaType.APPLICATION_JSON));
			streams.compute(request.sessionId(), (id, open) -> {
				List<Stream> list = open == null ? new CopyOnWriteArrayList<>() : open;
				list.add(opened);
				return list;
			});
			if (opened.released.get()) {
				removeEntry(opened);
			}
			log.info("Live stream opened for session {}, user {}", request.sessionId(), request.userId());
			return emitter;
		}
		catch (IOException | RuntimeException e) {
			if (stream != null) {
				release(stream);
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
	private void release(Stream stream) {
		if (!stream.released.compareAndSet(false, true)) {
			return;
		}
		unreserve(stream.request.userId());
		removeEntry(stream);
		log.info("Live stream closed for session {}, user {}", stream.request.sessionId(), stream.request.userId());
	}

	private void removeEntry(Stream stream) {
		streams.computeIfPresent(stream.request.sessionId(), (id, open) -> {
			open.remove(stream);
			return open.isEmpty() ? null : open;
		});
	}

	/** Queues a task for the stream; tasks of one stream run one at a time, in order, on a virtual thread. */
	private void submit(Stream stream, Runnable task) {
		if (stream.queue.size() >= MAX_QUEUED_PER_STREAM) {
			log.warn("Live stream for session {} is too slow, dropped", stream.request.sessionId());
			stream.queue.clear();
			release(stream);
			Thread.startVirtualThread(() -> close(stream));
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
		close(stream);
	}

	/** Writes one event; a failed write drops the stream and completes it, whatever the exception. */
	private boolean write(Stream stream, SseEmitter.SseEventBuilder event) {
		try {
			stream.emitter.send(event);
			return true;
		}
		catch (Exception e) {
			close(stream);
			return false;
		}
	}

	private void close(Stream stream) {
		release(stream);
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

	private void tick(Stream stream) {
		if (!write(stream, SseEmitter.event().comment("keepalive"))) {
			return;
		}
		tickChecks.acquireUninterruptibly();
		try {
			check(stream);
		}
		finally {
			tickChecks.release();
		}
	}

	private void check(Stream stream) {
		StreamRequest request = stream.request;
		User user = users.findById(request.userId()).orElse(null);
		if (user == null || !user.isActive() || user.getSessionVersion() != request.sessionVersion()
				|| httpSessions.findById(request.httpSessionId()) == null) {
			close(stream);
			return;
		}
		Instant now = clock.instant();
		SessionRow session = liveSessions.findById(request.sessionId()).orElse(null);
		Instant endedAt = session == null ? now : endedAt(session, now);
		if (endedAt != null) {
			sendEnded(stream, endedAt);
			return;
		}
		if (request.student() && !liveSessions.isParticipant(request.sessionId(), request.userId())) {
			close(stream);
		}
	}

	/** The end time of an ended or expired session, or null while it is running. */
	private Instant endedAt(SessionRow session, Instant now) {
		if (session.endedAt() != null) {
			return session.endedAt();
		}
		Instant expiresAt = session.startedAt().plus(properties.maxDuration());
		return expiresAt.isAfter(now) ? null : expiresAt;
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

		final AtomicBoolean ended = new AtomicBoolean();

		/** Set while a check of this stream runs, so a stalled client is not checked twice at once. */
		final AtomicBoolean ticking = new AtomicBoolean();

		Stream(StreamRequest request, SseEmitter emitter) {
			this.request = request;
			this.emitter = emitter;
		}
	}
}
