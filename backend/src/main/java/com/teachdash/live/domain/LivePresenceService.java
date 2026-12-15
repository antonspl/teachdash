package com.teachdash.live.domain;

import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.teachdash.common.ApiException;

/** The participants come from the database and the flags from the hub. */
@Service
public class LivePresenceService {

	private final LiveSessionService sessions;

	private final LiveEventHub hub;

	LivePresenceService(LiveSessionService sessions, LiveEventHub hub) {
		this.sessions = sessions;
		this.hub = hub;
	}

	public LiveTeacherPresenceResponse read(UUID teacherId, String id) {
		LiveSessionResponse session = sessions.read(teacherId, id);
		if (session.endedAt() != null) {
			throw ApiException.notFound();
		}
		Set<UUID> connected = hub.connectedStudents(session.id());
		return new LiveTeacherPresenceResponse(
				session.participants().stream()
						.map(participant -> new LiveParticipantPresence(participant.studentId(), participant.name(),
								connected.contains(participant.studentId())))
						.toList(),
				hub.teacherConnected(session.id()));
	}

	public LiveTeacherPresence readStudent(UUID studentId) {
		StudentLiveSessionResponse session = sessions.studentSession(studentId).orElseThrow(ApiException::notFound);
		return new LiveTeacherPresence(hub.teacherConnected(session.id()));
	}
}
