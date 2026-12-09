package com.teachdash.deleteimpact.domain;

import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.common.ApiException;
import com.teachdash.deleteimpact.persistence.DeleteImpactRepository;

@Service
@Transactional(readOnly = true)
public class DeleteImpactService {

	private final DeleteImpactRepository impact;

	DeleteImpactService(DeleteImpactRepository impact) {
		this.impact = impact;
	}

	public int forCourse(UUID teacherId, UUID courseId) {
		return impact.countForCourse(teacherId, courseId).orElseThrow(ApiException::notFound);
	}

	public int forLesson(UUID teacherId, UUID courseId, UUID lessonId) {
		return impact.countForLesson(teacherId, courseId, lessonId).orElseThrow(ApiException::notFound);
	}

	public int forPart(UUID teacherId, UUID courseId, UUID lessonId, UUID partId) {
		return impact.countForPart(teacherId, courseId, lessonId, partId).orElseThrow(ApiException::notFound);
	}

	public int forItem(UUID teacherId, UUID courseId, UUID lessonId, UUID partId, UUID itemId) {
		return impact.countForItem(teacherId, courseId, lessonId, partId, itemId).orElseThrow(ApiException::notFound);
	}
}
