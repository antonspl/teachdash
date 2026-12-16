package com.teachdash.jobs.support;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;

import com.teachdash.jobs.domain.JobContext;
import com.teachdash.jobs.domain.JobHandler;

import tools.jackson.databind.JsonNode;

/** A job handler that records its calls and does what the test tells it: nothing, block, throw, store progress. */
public class TestJobHandler implements JobHandler {

	/** What the handler saw when it was called. */
	public record Call(
			UUID jobId,
			JsonNode payload,
			int attempt,
			int maxAttempts,
			JsonNode progress,
			String threadName) {
	}

	@FunctionalInterface
	public interface Behavior {
		void run(JobContext ctx) throws Exception;
	}

	private static final long BLOCK_LIMIT_SECONDS = 60;

	private final String type;
	private final boolean erasePayload;
	private final List<Call> calls = new CopyOnWriteArrayList<>();
	private final Set<UUID> entered = ConcurrentHashMap.newKeySet();
	private final ConcurrentMap<UUID, CountDownLatch> gates = new ConcurrentHashMap<>();
	private final AtomicInteger running = new AtomicInteger();
	private final AtomicInteger maxRunning = new AtomicInteger();
	private volatile boolean open;
	private volatile Behavior behavior = ctx -> {
	};

	public TestJobHandler(String type) {
		this(type, false);
	}

	public TestJobHandler(String type, boolean erasePayload) {
		this.type = type;
		this.erasePayload = erasePayload;
	}

	@Override
	public String type() {
		return type;
	}

	@Override
	public boolean erasePayload() {
		return erasePayload;
	}

	@Override
	public void handle(JobContext ctx) {
		calls.add(new Call(ctx.jobId(), ctx.payload(), ctx.attempt(), ctx.maxAttempts(), ctx.progress(),
				Thread.currentThread().getName()));
		int now = running.incrementAndGet();
		maxRunning.accumulateAndGet(now, Math::max);
		try {
			behavior.run(ctx);
		}
		catch (RuntimeException e) {
			throw e;
		}
		catch (Exception e) {
			throw new IllegalStateException(e);
		}
		finally {
			running.decrementAndGet();
		}
	}

	/** Every call so far, in order. */
	public List<Call> calls() {
		return List.copyOf(calls);
	}

	public List<Call> callsFor(UUID jobId) {
		return calls().stream().filter(call -> call.jobId().equals(jobId)).toList();
	}

	/** Handlers running right now. */
	public int running() {
		return running.get();
	}

	/** The most handlers that ran at the same moment. */
	public int maxRunning() {
		return maxRunning.get();
	}

	/** The jobs whose handler started blocking (see {@link #blocking()}). */
	public Set<UUID> blocked() {
		return Set.copyOf(entered);
	}

	/** What every call does; the default does nothing. */
	public TestJobHandler onHandle(Behavior behavior) {
		this.behavior = behavior;
		return this;
	}

	/** Every call blocks its thread until {@link #release(UUID)} or {@link #releaseAll()}. */
	public TestJobHandler blocking() {
		return onHandle(ctx -> {
			entered.add(ctx.jobId());
			if (!open && !gate(ctx.jobId()).await(BLOCK_LIMIT_SECONDS, TimeUnit.SECONDS)) {
				throw new IllegalStateException("test handler was never released");
			}
		});
	}

	/** Every call throws the exception the supplier makes. */
	public TestJobHandler throwing(Supplier<? extends RuntimeException> exception) {
		return onHandle(ctx -> {
			throw exception.get();
		});
	}

	/** Every call stores the progress and returns. */
	public TestJobHandler storingProgress(JsonNode progress) {
		return onHandle(ctx -> ctx.setProgress(progress));
	}

	/** Lets the blocked call of this job go on, also when it has not started blocking yet. */
	public void release(UUID jobId) {
		gate(jobId).countDown();
	}

	/** Lets every blocked call go on, now and later. */
	public void releaseAll() {
		open = true;
		gates.values().forEach(CountDownLatch::countDown);
	}

	/** Back to the start state: records emptied, nothing blocks, nothing throws. */
	public void reset() {
		behavior = ctx -> {
		};
		open = false;
		calls.clear();
		entered.clear();
		gates.clear();
		running.set(0);
		maxRunning.set(0);
	}

	private CountDownLatch gate(UUID jobId) {
		return gates.computeIfAbsent(jobId, id -> new CountDownLatch(1));
	}
}
