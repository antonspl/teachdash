package com.teachdash.answers.persistence;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;

import com.teachdash.answers.support.PhotoAnswersApiTest;
import com.teachdash.media.support.AnswerFiles.Link;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.media.support.PhotoFixtures;
import com.teachdash.support.TestClient;

/** item-photo-answer R2-S9: what happens to the answer and its links when the item, the student or the teacher goes. */
class PhotoAnswerLinkTest extends PhotoAnswersApiTest {

	@Test
	@DisplayName("[item-photo-answer/R2-S9] Deleting the answer removes the links and keeps the files, and a linked photo cannot be deleted directly")
	void deletingTheAnswerRemovesTheLinksAndKeepsTheFiles() {
		// given teacher A with the students Anna and Борис, each with an answer to a photo-answer item linking two image answer files (four files, F1 to F4)
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen anna = openVoiceLesson(teacherA, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID borisId = anotherVoiceStudent(anna, "Борис", "boris@example.com");
		UUID annaItem = photoItem(teacherA, anna.part(), 1, 3);
		UUID borisItem = photoItem(teacherA, anna.part(), 2, 3);
		List<Row> annaFiles = files().linkedImages(anna.student(), teacherA, annaItem, PhotoFixtures.png(300),
				PhotoFixtures.jpeg(300));
		List<Row> borisFiles = files().linkedImages(borisId, teacherA, borisItem, PhotoFixtures.png(301),
				PhotoFixtures.webp(300));
		// and a student Вера of teacher B with a linked answer
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		VoiceOpen vera = openVoiceLesson(teacherB, "Грамматика", "ru", null, "Вера", "vera@example.com");
		UUID veraItem = photoItem(teacherB, vera.part(), 1, 3);
		List<Row> veraFiles = files().linkedImages(vera.student(), teacherB, veraItem, PhotoFixtures.png(302),
				PhotoFixtures.png(303));
		TestClient teacher = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();

		// when teacher A deletes Anna's item
		var deletedItem = teacher.delete(itemUrl(anna.course(), anna.lesson(), anna.part(), annaItem));
		boolean annaAnswerGone = readAnswer(anna.student(), annaItem) == null;
		long annaLinksAfterItem = files().links().stream().filter(link -> link.studentId().equals(anna.student()))
				.count();
		// and then removes Борис from their students
		var removed = teacher.delete("/api/teacher/students/" + borisId);
		boolean borisAnswerGone = readAnswer(borisId, borisItem) == null;
		long borisLinksAfterRemoval = files().links().stream().filter(link -> link.studentId().equals(borisId)).count();
		// and then the admin deactivates teacher A
		var deactivated = admin.post("/api/admin/teachers/" + teacherA + "/deactivate");
		// and a direct delete from media_files of one of Вера's linked files is attempted
		Row veraFirst = veraFiles.get(0);
		var attempt = assertThrows(DataAccessException.class,
				() -> jdbc.sql("delete from media_files where id = :id").param("id", veraFirst.id()).update());

		// then after the first step Anna's answer and her answer_media rows are gone
		deletedItem.then().statusCode(204);
		assertTrue(annaAnswerGone);
		assertEquals(0, annaLinksAfterItem);
		// and after the second Борис's answer and links are gone
		removed.then().statusCode(204);
		assertTrue(borisAnswerGone);
		assertEquals(0, borisLinksAfterRemoval);
		// and answers has exactly the one row of Вера and answer_media exactly her two rows
		deactivated.then().statusCode(204);
		assertEquals(1, countAnswers());
		assertNull(readAnswer(anna.student(), annaItem));
		assertEquals(Set.of(new Link(vera.student(), veraItem, veraFiles.get(0).id()),
				new Link(vera.student(), veraItem, veraFiles.get(1).id())), Set.copyOf(files().links()));
		assertEquals(2, files().links().size());
		// and the media_files rows and the bytes of all six files stay until media-cleanup removes them after the grace
		for (Row file : List.of(annaFiles.get(0), annaFiles.get(1), borisFiles.get(0), borisFiles.get(1),
				veraFiles.get(0), veraFiles.get(1))) {
			assertTrue(files().rowExists(file.id()));
			assertTrue(files().bytesExist(file));
		}
		// and the direct delete is refused by the database and Вера's files, answer and links are unchanged
		assertTrue(attempt.getMessage() != null);
		assertEquals(json("{\"mediaIds\": [\"" + veraFiles.get(0).id() + "\", \"" + veraFiles.get(1).id() + "\"]}"),
				answerOf(readAnswer(vera.student(), veraItem)));
	}
}
