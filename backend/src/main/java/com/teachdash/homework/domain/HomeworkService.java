package com.teachdash.homework.domain;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.teachdash.common.ApiException;

// STUB (pass 1): every call answers 501; pass 2 rewrites it.
@Service
public class HomeworkService {

	public void notImplemented() {
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
