package com.teachdash.answers.domain;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.teachdash.common.ApiException;

@Service
public class AnswerVerdictService {

	/** STUB (pass 1): answers 501 until the verdict is implemented. */
	public void set(UUID teacherId, UUID courseId, UUID studentId, UUID lessonId, UUID itemId, String body) {
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}

	/** STUB (pass 1): answers 501 until the verdict is implemented. */
	public void clear(UUID teacherId, UUID courseId, UUID studentId, UUID lessonId, UUID itemId) {
		throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "NOT_IMPLEMENTED");
	}
}
