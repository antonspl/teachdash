package com.teachdash.common.search;

import java.util.List;

public record PagedResponse<T>(
		List<T> items,
		long total) {
}
