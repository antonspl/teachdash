package com.teachdash.live.domain;

/** The payload of presence-changed for the teacher, sent to the student streams. */
public record LiveTeacherPresence(
		boolean teacherConnected) {
}
