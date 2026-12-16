package com.teachdash.jobs.support;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.function.BooleanSupplier;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.AutowireCapableBeanFactory;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.Environment;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.teachdash.TeachdashApplication;
import com.teachdash.jobs.domain.JobWorker;
import com.teachdash.jobs.persistence.JobRepository;
import com.teachdash.support.ApiTest;

import io.micrometer.core.instrument.MeterRegistry;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Base of the job tests: the test handlers (limits set below), direct row access, the metrics reader, a way to build
 * a second worker on the same database, and threads that call the worker the way a polling loop would.
 */
@Import(JobTestConfig.class)
@TestPropertySource(properties = {
		"teachdash.jobs.concurrency.many=100",
		"teachdash.jobs.concurrency.single=1",
		"teachdash.jobs.concurrency-per-key.keyed=1",
		"teachdash.jobs.lease.echo=5m",
})
public abstract class JobTest extends ApiTest {

	protected static final JsonMapper JSON = JsonMapper.builder().build();

	private static final Duration AWAIT_LIMIT = Duration.ofSeconds(5);

	@Autowired
	protected JobWorker worker;

	@Autowired
	protected JobRepository repository;

	@Autowired
	protected TestJobHandler echo;

	@Autowired
	protected TestJobHandler many;

	@Autowired
	protected TestJobHandler capped;

	@Autowired
	protected TestJobHandler single;

	@Autowired
	protected TestJobHandler keyed;

	@Autowired
	protected TestJobHandler erasing;

	@Autowired
	protected List<TestJobHandler> handlers;

	@Autowired
	protected PlatformTransactionManager transactionManager;

	@Autowired
	private AutowireCapableBeanFactory beanFactory;

	@Autowired
	private MeterRegistry meterRegistry;

	@Autowired
	private Environment environment;

	protected JobRows rows;
	protected JobMetrics metrics;
	protected TransactionTemplate transaction;

	private ExecutorService threads;

	@BeforeEach
	void setUpJobTest() {
		handlers.forEach(TestJobHandler::reset);
		rows = new JobRows(jdbc, clock);
		metrics = new JobMetrics(meterRegistry);
		metrics.snapshot();
		transaction = new TransactionTemplate(transactionManager);
		threads = Executors.newCachedThreadPool();
	}

	@AfterEach
	void tearDownJobTest() throws InterruptedException {
		handlers.forEach(TestJobHandler::releaseAll);
		threads.shutdownNow();
		threads.awaitTermination(10, TimeUnit.SECONDS);
	}

	/** A second worker with the same wiring as {@link #worker}, on the same database; no polling loop is started. */
	protected JobWorker newWorker() {
		return (JobWorker) beanFactory.autowire(JobWorker.class, AutowireCapableBeanFactory.AUTOWIRE_CONSTRUCTOR,
				false);
	}

	protected static JsonNode json(String text) {
		return JSON.readTree(text);
	}

	/** Runs the tasks on separate threads, started at the same moment; a failure shows when a future is read. */
	protected List<Future<?>> runTogether(Runnable... tasks) {
		CountDownLatch go = new CountDownLatch(1);
		List<Future<?>> futures = new ArrayList<>();
		for (Runnable task : tasks) {
			futures.add(threads.submit(() -> {
				go.await();
				task.run();
				return null;
			}));
		}
		go.countDown();
		return futures;
	}

	/** One thread per worker, each calling runDue, started together; they may still block in a handler. */
	protected List<Future<?>> runDueTogether(JobWorker... workers) {
		Runnable[] tasks = new Runnable[workers.length];
		for (int i = 0; i < workers.length; i++) {
			JobWorker each = workers[i];
			tasks[i] = each::runDue;
		}
		return runTogether(tasks);
	}

	/** Waits for the futures; a handler or worker failure on a thread is thrown here. */
	protected void join(List<Future<?>> futures) {
		for (Future<?> future : futures) {
			try {
				future.get(AWAIT_LIMIT.toSeconds(), TimeUnit.SECONDS);
			}
			catch (ExecutionException e) {
				throw e.getCause() instanceof RuntimeException cause ? cause : new IllegalStateException(e.getCause());
			}
			catch (InterruptedException | TimeoutException e) {
				throw new AssertionError("A worker thread did not return: " + e, e);
			}
		}
	}

	/** Polls until the condition holds or the limit passes; a timeout is an assertion failure. */
	protected void await(String what, BooleanSupplier condition) {
		long deadline = System.nanoTime() + AWAIT_LIMIT.toNanos();
		while (!condition.getAsBoolean()) {
			if (System.nanoTime() > deadline) {
				throw new AssertionError("Timed out waiting for " + what);
			}
			try {
				Thread.sleep(20);
			}
			catch (InterruptedException e) {
				Thread.currentThread().interrupt();
				throw new AssertionError("Interrupted waiting for " + what, e);
			}
		}
	}

	protected static void pause(Duration duration) {
		try {
			Thread.sleep(duration.toMillis());
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
		}
	}

	protected String statusOf(UUID id) {
		return rows.read(id).status();
	}

	/**
	 * Starts the application again in this JVM on the same database, with the extra configuration class and
	 * properties, no polling worker and no test profile; the caller closes it.
	 */
	protected ConfigurableApplicationContext startSecondApplication(Class<?> extra, Map<String, String> properties) {
		List<String> all = new ArrayList<>(List.of(
				"server.port=0",
				"spring.main.banner-mode=off",
				"teachdash.jobs.worker.enabled=false",
				"teachdash.media.cleanup.enabled=false",
				"spring.datasource.url=" + environment.getProperty("spring.datasource.url"),
				"spring.datasource.username=" + environment.getProperty("spring.datasource.username"),
				"spring.datasource.password=" + environment.getProperty("spring.datasource.password"),
				"teachdash.media.dir=" + environment.getProperty("teachdash.media.dir"),
				"APP_BASE_URL=" + environment.getProperty("APP_BASE_URL")));
		properties.forEach((name, value) -> all.add(name + "=" + value));
		return new SpringApplicationBuilder(TeachdashApplication.class, extra)
				.web(WebApplicationType.SERVLET)
				.properties(all.toArray(String[]::new))
				.run();
	}
}
