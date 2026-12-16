package com.teachdash.jobs.domain;

import java.util.List;

/** The jobs a claim took and the number of expired jobs it failed for good with no attempt left. */
public record ClaimResult(
		List<ClaimedJob> claimed,
		int leaseExpired) {
}
