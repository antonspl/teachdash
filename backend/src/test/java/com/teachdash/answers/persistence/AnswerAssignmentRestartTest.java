package com.teachdash.answers.persistence;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.answers.support.VoiceAnswersApiTest;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.media.support.RecordingFixtures;
import com.teachdash.support.TestClient;

/** answers R6-S5: nothing of an ended assignment comes back when the student is assigned again. */
class AnswerAssignmentRestartTest extends VoiceAnswersApiTest {

	@Test
	@DisplayName("[answers/R6-S5] An unassign with an answer file, then assigning again, brings nothing back")
	void anUnassignWithAnAnswerFileThenAssigningAgainBringsNothingBack() {
		// given a logged-in student "Anna Smith" assigned to the course "English B1" of teacher A, with a lesson open holding a voice-recording item
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna Smith", "anna@example.com");
		UUID item = voiceItem(teacher, open.part(), 1);
		// and an answer with a recorded file linked to it
		Row file = files().linkedFile(open.student(), teacher, item, RecordingFixtures.webm(300));
		TestClient client = loggedInAs("a@example.com");
		String assignment = "/api/teacher/courses/" + open.course() + "/students/" + open.student();

		// when teacher A removes the assignment
		client.delete(assignment).then().statusCode(204);
		long answersAfterUnassign = countAnswers();
		List<?> linksAfterUnassign = files().links();
		boolean fileKept = files().rowExists(file.id()) && files().bytesExist(file);
		// and assigns Anna to the course again and opens the lesson for her
		client.put(assignment).then().statusCode(204);
		open(client, open.course(), open.student(), open.lesson()).then().statusCode(204);
		// and then the media cleanup runs after the injected clock is moved past the grace period
		testClock().advance(Duration.ofDays(7).plusMinutes(1));
		cleanup.run();

		// then after the unassign the answer and its file link are gone and the file row is still there
		assertEquals(0, answersAfterUnassign);
		assertEquals(List.of(), linksAfterUnassign);
		assertTrue(fileKept);
		// and after the new assignment and the opening of the lesson Anna has no answers row and no answer_media row
		assertNull(readAnswer(open.student(), item));
		assertEquals(0, countAnswers());
		assertEquals(List.of(), files().links());
		// and the cleanup run deletes the file row and its bytes
		assertFalse(files().rowExists(file.id()));
		assertFalse(files().bytesExist(file));
	}
}
