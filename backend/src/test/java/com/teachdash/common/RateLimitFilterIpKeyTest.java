package com.teachdash.common;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

/** D19 and D27: the one IP key function that every limiter and the login pair key use. */
class RateLimitFilterIpKeyTest {

	@Test
	@DisplayName("An IPv6 address is keyed by its /64 prefix")
	void anIpv6AddressIsKeyedByItsPrefix() {
		assertEquals(RateLimitFilter.ipKey("2001:db8:1:2::1"),
				RateLimitFilter.ipKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd"));
		assertNotEquals(RateLimitFilter.ipKey("2001:db8:1:2::1"), RateLimitFilter.ipKey("2001:db8:1:3::1"));
	}

	@Test
	@DisplayName("An IPv4 and an IPv4-mapped IPv6 address are keyed by the full address")
	void anIpv4AddressIsKeyedByTheFullAddress() {
		assertNotEquals(RateLimitFilter.ipKey("203.0.113.5"), RateLimitFilter.ipKey("203.0.113.6"));
		assertNotEquals(RateLimitFilter.ipKey("::ffff:203.0.113.5"), RateLimitFilter.ipKey("::ffff:203.0.113.6"));
		assertEquals(RateLimitFilter.ipKey("203.0.113.5"), RateLimitFilter.ipKey("::ffff:203.0.113.5"));
	}

	@Test
	@DisplayName("An IPv6 zone id is dropped before keying")
	void anIpv6ZoneIdIsDropped() {
		assertEquals(RateLimitFilter.ipKey("fe80::1"), RateLimitFilter.ipKey("fe80::1%eth0"));
		assertEquals(RateLimitFilter.ipKey("fe80::1%eth0"), RateLimitFilter.ipKey("fe80::2%eth1"));
	}

	@Test
	@DisplayName("An address that does not parse is keyed by its raw string and never throws")
	void anUnparsableAddressIsKeyedByItsRawString() {
		assertDoesNotThrow(() -> RateLimitFilter.ipKey("not-an-ip"));
		assertEquals("not-an-ip", RateLimitFilter.ipKey("not-an-ip"));
	}

	@Test
	@DisplayName("A string with a colon that is not an address is keyed by its raw string without a lookup")
	void aNonAddressWithAColonIsKeyedByItsRawString() {
		assertEquals("g::1", RateLimitFilter.ipKey("g::1"));
		assertEquals("host:80", RateLimitFilter.ipKey("host:80"));
		assertEquals(".:1", RateLimitFilter.ipKey(".:1"));
	}

	@Test
	@DisplayName("A full map drops the below-limit window with the lowest count before an older one with a higher count")
	void aFullMapDropsTheLowestCountFirst() throws Exception {
		// given a full map of A (count 2 of 3, oldest), B (count 1) and C (at its limit)
		EvictionHarness h = new EvictionHarness(3);
		h.hit("10.0.0.1", 0);
		h.hit("10.0.0.1", 0);
		h.hit("10.0.0.2", 1_000);
		h.hit("10.0.0.3", 2_000);
		h.hit("10.0.0.3", 2_000);
		h.hit("10.0.0.3", 2_000);

		// when a new key arrives
		int newKey = h.hit("10.0.0.4", 3_000);

		// then B is dropped, A and C keep their counts
		assertEquals(200, newKey);
		assertEquals(200, h.hit("10.0.0.1", 3_100));
		assertEquals(429, h.hit("10.0.0.1", 3_200));
		assertEquals(429, h.hit("10.0.0.3", 3_300));
	}

	@Test
	@DisplayName("A full map drops the oldest of the below-limit windows with the same count and never one at its limit")
	void aFullMapDropsTheOldestOnATie() throws Exception {
		// given a full map of A (oldest) and B with count 1, and C at its limit
		EvictionHarness h = new EvictionHarness(2);
		h.hit("10.0.0.9", 0);
		h.hit("10.0.0.2", 1_000);
		h.hit("10.0.0.3", 2_000);
		h.hit("10.0.0.3", 2_000);

		// when a new key arrives
		int newKey = h.hit("10.0.0.4", 3_000);

		// then A is dropped, B still holds its count and C is still limited
		assertEquals(200, newKey);
		assertEquals(200, h.hit("10.0.0.2", 3_100));
		assertEquals(429, h.hit("10.0.0.2", 3_200));
		assertEquals(429, h.hit("10.0.0.3", 3_300));
	}

	@Test
	@DisplayName("A full map drops an expired window before any below-limit window")
	void aFullMapDropsExpiredWindowsFirst() throws Exception {
		// given A (at its limit) about to expire, B below its limit and C at its limit
		EvictionHarness h = new EvictionHarness(2);
		h.hit("10.0.0.1", 0);
		h.hit("10.0.0.1", 0);
		h.hit("10.0.0.2", 5_000);
		h.hit("10.0.0.3", 6_000);
		// and a full-map request that suppresses the next sweep while A is still live
		h.hit("10.0.0.3", 9_500);

		// when a new key arrives after A expired, inside the sweep suppression
		int newKey = h.hit("10.0.0.4", 10_200);

		// then only A is dropped: B still holds its count and C is still limited
		assertEquals(200, newKey);
		assertEquals(200, h.hit("10.0.0.2", 10_300));
		assertEquals(429, h.hit("10.0.0.2", 10_400));
		assertEquals(429, h.hit("10.0.0.3", 10_500));
	}

	private static final class EvictionHarness {

		private static final Instant START = Instant.parse("2030-01-01T00:00:00Z");

		private final MutableClock clock = new MutableClock();
		private final RateLimitFilter filter;

		EvictionHarness(int limit) {
			Duration window = Duration.ofSeconds(10);
			filter = new RateLimitFilter(clock, 100, window, limit, window, 100, window, 100, window, 100, window,
					100, window, 100, window, 3);
		}

		int hit(String ip, long millisSinceStart) throws Exception {
			clock.instant = START.plusMillis(millisSinceStart);
			MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/join-links/join");
			request.setServletPath("/api/join-links/join");
			request.setRemoteAddr(ip);
			MockHttpServletResponse response = new MockHttpServletResponse();
			filter.doFilter(request, response, new MockFilterChain());
			return response.getStatus();
		}
	}

	private static final class MutableClock extends Clock {

		private Instant instant = Instant.EPOCH;

		@Override
		public ZoneOffset getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(java.time.ZoneId zone) {
			return this;
		}

		@Override
		public Instant instant() {
			return instant;
		}
	}
}
