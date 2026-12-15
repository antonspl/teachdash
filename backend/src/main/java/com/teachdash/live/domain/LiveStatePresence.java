package com.teachdash.live.domain;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

/** The presence in the first state event: the participants are for the teacher only. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record LiveStatePresence(
		boolean teacherConnected,
		List<LivePresenceEntry> participants) {
}
