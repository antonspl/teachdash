package com.teachdash.mail.support;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.teachdash.jobs.domain.JobWorker;
import com.teachdash.jobs.support.JobRows;
import com.teachdash.mail.domain.MailLocale;
import com.teachdash.mail.domain.MailService;
import com.teachdash.support.ApiTest;
import com.teachdash.support.RecordingMailSender;

/**
 * Base of the mail tests: the real service, the real handler and the worker, with the recording sender. The throttle
 * keeps its state between tests, so every test uses addresses of its own (see {@link #address(String)}).
 */
public abstract class MailTest extends ApiTest {

	protected static final String MAIL_JOB = "mail.send";

	@Autowired
	protected MailService mailService;

	@Autowired
	protected JobWorker worker;

	@Autowired
	protected RecordingMailSender sender;

	@Autowired
	private PlatformTransactionManager transactionManager;

	private final Map<String, Set<UUID>> enqueuedIds = new HashMap<>();

	protected JobRows rows;
	protected TransactionTemplate transaction;

	@BeforeEach
	void setUpMailTest() {
		rows = new JobRows(jdbc, clock);
		transaction = new TransactionTemplate(transactionManager);
		sender.reset();
		enqueuedIds.clear();
	}

	/** An address no other test uses, so the throttle of one test does not touch another. */
	protected static String address(String name) {
		return name + "." + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
	}

	/** Enqueues the template of the tests in a transaction that commits. */
	protected void enqueueHello(String to) {
		enqueueInTransaction(to, "test-hello", MailLocale.EN, Map.of("name", "Anna"));
	}

	protected void enqueueInTransaction(String to, String template, MailLocale locale, Map<String, String> params) {
		tracked(to, () -> transaction
				.executeWithoutResult(status -> mailService.enqueue(to, template, locale, params)));
	}

	/** Runs an enqueue and remembers the ids of the new mail jobs for the recipient, as the payload is erased later. */
	protected void tracked(String to, Runnable enqueue) {
		Set<UUID> before = mailJobs().stream().map(JobRows.Row::id).collect(java.util.stream.Collectors.toSet());
		enqueue.run();
		mailJobs().stream()
				.map(JobRows.Row::id)
				.filter(id -> !before.contains(id))
				.forEach(id -> enqueuedIds.computeIfAbsent(to, key -> new HashSet<>()).add(id));
	}

	/** The stored mail jobs for the recipient, found by the id taken at enqueue or by the address in the payload. */
	protected List<JobRows.Row> jobsFor(String to) {
		return rows.readAll().stream()
				.filter(row -> MAIL_JOB.equals(row.type()))
				.filter(row -> enqueuedIds.getOrDefault(to, Set.of()).contains(row.id())
						|| to.equals(row.payload().path("to").asString()))
				.toList();
	}

	protected List<JobRows.Row> mailJobs() {
		return rows.readAll().stream().filter(row -> MAIL_JOB.equals(row.type())).toList();
	}
}
