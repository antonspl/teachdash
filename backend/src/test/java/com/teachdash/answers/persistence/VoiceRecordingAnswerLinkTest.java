package com.teachdash.answers.persistence;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;

import com.teachdash.answers.support.VoiceAnswersApiTest;
import com.teachdash.media.support.AnswerFiles.Link;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.media.support.RecordingFixtures;
import com.teachdash.support.TestClient;

/** item-voice-recording R2: what happens to the answer and its link when the item, the student or the teacher goes (R2-S6, R2-S9). */
class VoiceRecordingAnswerLinkTest extends VoiceAnswersApiTest {

	private Throwable runCatching() {
		try {
			cleanup.run();
			return null;
		}
		catch (RuntimeException e) {
			return e;
		}
	}

	@Test
	@DisplayName("[item-voice-recording/R2-S6] Deleting the answer removes the link and keeps the file, and a linked file cannot be deleted directly")
	void deletingTheAnswerRemovesTheLinkAndKeepsTheFile() {
		// given teacher A with the students Anna and Борис, each with an answer to a voice-recording item and the answer file linked
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen anna = openVoiceLesson(teacherA, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID borisId = anotherVoiceStudent(anna, "Борис", "boris@example.com");
		UUID annaItem = voiceItem(teacherA, anna.part(), 1);
		UUID borisItem = voiceItem(teacherA, anna.part(), 2);
		Row annaFile = files().linkedFile(anna.student(), teacherA, annaItem, RecordingFixtures.webm(300));
		Row borisFile = files().linkedFile(borisId, teacherA, borisItem, RecordingFixtures.webm(300));
		// and a student Вера of teacher B with a linked answer
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		VoiceOpen vera = openVoiceLesson(teacherB, "Грамматика", "ru", null, "Вера", "vera@example.com");
		UUID veraItem = voiceItem(teacherB, vera.part(), 1);
		Row veraFile = files().linkedFile(vera.student(), teacherB, veraItem, RecordingFixtures.webm(300));
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A deletes Anna's item
		teacher.delete(itemUrl(anna.course(), anna.lesson(), anna.part(), annaItem)).then().statusCode(204);
		List<Link> linksAfterItem = files().links();
		boolean annaAnswerGone = readAnswer(anna.student(), annaItem) == null;
		// and then removes Борис from their students
		teacher.delete("/api/teacher/students/" + borisId).then().statusCode(204);
		List<Link> linksAfterRemoval = files().links();
		boolean borisAnswerGone = readAnswer(borisId, borisItem) == null;
		// and then a direct delete from media_files of Вера's linked file is attempted
		assertThrows(DataAccessException.class,
				() -> jdbc.sql("delete from media_files where id = :id").param("id", veraFile.id()).update());

		// then after the first step Anna's answer and her answer_media row are gone
		assertTrue(annaAnswerGone);
		assertEquals(2, linksAfterItem.size());
		// and after the second Борис's answer and link are gone
		assertTrue(borisAnswerGone);
		assertEquals(List.of(new Link(vera.student(), veraItem, veraFile.id())), linksAfterRemoval);
		// and the media_files rows and the bytes of both files stay
		for (Row file : List.of(annaFile, borisFile)) {
			assertTrue(files().rowExists(file.id()));
			assertTrue(files().bytesExist(file));
		}
		// and Вера's file, answer and link are unchanged
		assertTrue(files().rowExists(veraFile.id()));
		assertTrue(files().bytesExist(veraFile));
		assertEquals(json("{\"mediaId\": \"" + veraFile.id() + "\"}"), answerOf(readAnswer(vera.student(), veraItem)));
		assertEquals(List.of(new Link(vera.student(), veraItem, veraFile.id())), files().links());
	}

	@Test
	@DisplayName("[item-voice-recording/R2-S9] Deactivating the teacher deletes the answers and links, the files are cleaned after the grace and the teacher can no longer read them")
	void deactivatingTheTeacherDeletesTheAnswersAndTheFilesAreCleanedAfterTheGrace() {
		// given teacher A with the students Anna and Борис, each with an answer to a voice-recording item with a linked answer file
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen anna = openVoiceLesson(teacherA, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID borisId = anotherVoiceStudent(anna, "Борис", "boris@example.com");
		UUID annaItem = voiceItem(teacherA, anna.part(), 1);
		UUID borisItem = voiceItem(teacherA, anna.part(), 2);
		Row annaFile = files().linkedFile(anna.student(), teacherA, annaItem, RecordingFixtures.webm(300));
		Row borisFile = files().linkedFile(borisId, teacherA, borisItem, RecordingFixtures.webm(300));
		// and teacher B's student Вера with a linked answer
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		VoiceOpen vera = openVoiceLesson(teacherB, "Грамматика", "ru", null, "Вера", "vera@example.com");
		UUID veraItem = voiceItem(teacherB, vera.part(), 1);
		Row veraFile = files().linkedFile(vera.student(), teacherB, veraItem, RecordingFixtures.webm(300));
		TestClient teacher = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();

		// when the admin deactivates teacher A, then teacher A requests GET /api/media/{F} of Anna's file
		admin.post("/api/admin/teachers/" + teacherA + "/deactivate").then().statusCode(204);
		long answersAfterDeactivation = countAnswers();
		List<Link> linksAfterDeactivation = files().links();
		var teacherRead = teacher.get("/api/media/" + annaFile.id());
		boolean filesStayed = files().rowExists(annaFile.id()) && files().rowExists(borisFile.id())
				&& files().bytesExist(annaFile) && files().bytesExist(borisFile);
		// and then the clock passes the grace and a cleanup run happens
		testClock().advance(Duration.ofDays(7).plusMinutes(1));
		Throwable runFailure = runCatching();

		// then after the deactivation the answers and the answer_media rows of Anna and Борис are gone
		assertEquals(1, answersAfterDeactivation);
		assertEquals(List.of(new Link(vera.student(), veraItem, veraFile.id())), linksAfterDeactivation);
		// and their media_files rows and bytes stay
		assertTrue(filesStayed);
		assertNull(runFailure);
		// and teacher A's request is 401 UNAUTHENTICATED
		teacherRead.then().statusCode(401);
		assertEquals("UNAUTHENTICATED", teacherRead.jsonPath().getString("code"));
		// and Вера's answer, link and file are unchanged
		assertEquals(json("{\"mediaId\": \"" + veraFile.id() + "\"}"), answerOf(readAnswer(vera.student(), veraItem)));
		assertEquals(List.of(new Link(vera.student(), veraItem, veraFile.id())), files().links());
		// and after the run the files of Anna and Борис are gone (rows and bytes) and Вера's file stays
		assertEquals(false, files().rowExists(annaFile.id()));
		assertEquals(false, files().rowExists(borisFile.id()));
		assertEquals(false, files().bytesExist(annaFile));
		assertEquals(false, files().bytesExist(borisFile));
		assertTrue(files().rowExists(veraFile.id()));
		assertTrue(files().bytesExist(veraFile));
	}
}
