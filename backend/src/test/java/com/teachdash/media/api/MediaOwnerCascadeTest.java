package com.teachdash.media.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.media.support.MediaApiTest;
import com.teachdash.media.support.MediaFixtures;

/** media-files R1-S12, a database constraint check. */
class MediaOwnerCascadeTest extends MediaApiTest {

	@Test
	@DisplayName("[media-files/R1-S12] Deleting a teacher removes the rows of their files")
	void deletingTeacherRemovesRows() {
		// given teacher A with two files and teacher B with one file, all stored
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		createImageFile(teacherA, MediaFixtures.png(), "image/png");
		createImageFile(teacherA, MediaFixtures.gif(), "image/gif");
		MediaRow ofB = createImageFile(teacherB, MediaFixtures.jpeg(), "image/jpeg");

		// when teacher A is deleted in the database
		jdbc.sql("delete from users where id = :id").param("id", teacherA).update();

		// then the rows of teacher A are gone, the row of teacher B stays, and all three files stay stored
		assertEquals(List.of(ofB.id()), mediaRows().stream().map(MediaRow::id).toList());
		assertEquals(3, storedKeys().size());
	}
}
