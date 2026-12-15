package com.teachdash.live.domain;

import java.util.List;

public record LiveTeacherPresenceResponse(
		List<LiveParticipantPresence> participants,
		boolean teacherConnected) {
}
