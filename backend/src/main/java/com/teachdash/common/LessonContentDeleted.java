package com.teachdash.common;

import java.util.UUID;

/** Published inside the transaction of a part or item delete, so live follow state can be re-read after commit. */
public record LessonContentDeleted(
		UUID lessonId) {
}
