package com.teachdash.media.persistence;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.answers.support.VoiceAnswersApiTest;
import com.teachdash.media.support.AnswerFiles.Link;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.media.support.RecordingFixtures;
import com.teachdash.support.TestClient;

/** media-files R4-S9: the rows of a student's answer files go with the user row, after the assignment has ended. */
class AnswerFileCascadeTest extends VoiceAnswersApiTest {

	@Test
	@DisplayName("[media-files/R4-S9] Deleting a student's user row removes the rows of their answer files after the assignment has ended")
	void deletingAStudentsUserRowRemovesTheRowsOfTheirAnswerFiles() {
		// given a student Anna of teacher A with two answer files, one linked by her answer to a voice-recording item, and a student Борис with one linked answer file
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen anna = openVoiceLesson(teacherA, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID borisId = anotherVoiceStudent(anna, "Борис", "boris@example.com");
		UUID annaItem = voiceItem(teacherA, anna.part(), 1);
		UUID borisItem = voiceItem(teacherA, anna.part(), 2);
		Row linked = files().linkedFile(anna.student(), teacherA, annaItem, RecordingFixtures.webm(300));
		Row free = files().create(anna.student(), teacherA, RecordingFixtures.webm(300));
		Row borisFile = files().linkedFile(borisId, teacherA, borisItem, RecordingFixtures.webm(300));
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A removes Anna from their students
		teacher.delete("/api/teacher/students/" + anna.student()).then().statusCode(204);
		boolean answerGone = readAnswer(anna.student(), annaItem) == null;
		List<Link> linksAfterRemoval = files().links();
		boolean bothRowsStay = files().rowExists(linked.id()) && files().rowExists(free.id());
		// and then Anna's user row is deleted in the database
		int deleted = jdbc.sql("delete from users where id = :id").param("id", anna.student()).update();

		// then after the first step Anna's answers and answer_media row are gone and her two media_files rows stay
		assertTrue(answerGone);
		assertEquals(List.of(new Link(borisId, borisItem, borisFile.id())), linksAfterRemoval);
		assertTrue(bothRowsStay);
		// and the delete of the user row succeeds, Anna's media_files rows are gone by cascade
		assertEquals(1, deleted);
		assertFalse(files().rowExists(linked.id()));
		assertFalse(files().rowExists(free.id()));
		// and Борис's rows and link stay
		assertTrue(files().rowExists(borisFile.id()));
		assertEquals(List.of(new Link(borisId, borisItem, borisFile.id())), files().links());
		// and the bytes of Anna's files stay in the storage
		assertTrue(files().bytesExist(linked));
		assertTrue(files().bytesExist(free));
	}
}
