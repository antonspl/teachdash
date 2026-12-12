package com.teachdash.common;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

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
}
