package com.teachdash.accounts.support;

import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;

import com.teachdash.accounts.domain.PasswordResetExecutor;

/** Keeps the tasks it gets while held and runs them on the calling thread when released; runs them at once otherwise. */
public final class HoldableExecutor implements PasswordResetExecutor {

	private final Queue<Runnable> held = new ConcurrentLinkedQueue<>();
	private volatile boolean holding;

	public void hold() {
		holding = true;
	}

	public void release() {
		holding = false;
		for (Runnable task = held.poll(); task != null; task = held.poll()) {
			task.run();
		}
	}

	@Override
	public void execute(Runnable task) {
		if (holding) {
			held.add(task);
		}
		else {
			task.run();
		}
	}
}
