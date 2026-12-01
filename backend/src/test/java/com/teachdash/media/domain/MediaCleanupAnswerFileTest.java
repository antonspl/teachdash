package com.teachdash.media.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.media.support.AnswerFiles;
import com.teachdash.media.support.AnswerFiles.Row;
import com.teachdash.media.support.MediaCleanupTestBase;
import com.teachdash.media.support.RecordingFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** media-cleanup R1-S14 and R1-S16: answer files are candidates only while no answer links them. */
class MediaCleanupAnswerFileTest extends MediaCleanupTestBase {

	private static final Duration OLD = Duration.ofDays(8);

	private UUID student(UUID teacher, UUID course, String name, String email) {
		UUID student = createUser("STUDENT", name, email, "student-pass-1", true);
		assignStudent(teacher, student);
		assignCourse(course, student);
		return student;
	}

	private UUID voiceItem(UUID teacher, UUID part, int position) {
		return createItem(teacher, part, "voice-recording",
				"{\"prompt\":\"Read.\",\"timeLimitSeconds\":60}", position);
	}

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
	@DisplayName("[media-cleanup/R1-S14] An answer file is kept while an answer links it and goes once it is unlinked and the grace has passed")
	void anAnswerFileIsKeptWhileAnAnswerLinksIt() {
		// given the students Anna, Борис and Вера of teacher A
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		Place place = place(teacher);
		UUID anna = student(teacher, place.course(), "Anna", "anna@example.com");
		UUID boris = student(teacher, place.course(), "Борис", "boris@example.com");
		UUID vera = student(teacher, place.course(), "Вера", "vera@example.com");
		UUID annaItem = voiceItem(teacher, place.part(), 1);
		UUID borisItem = voiceItem(teacher, place.part(), 2);
		UUID veraItem = voiceItem(teacher, place.part(), 3);
		AnswerFiles files = answerFiles();
		Instant old = Instant.now(clock).minus(OLD);
		// and Anna's answer files F1 (linked by her answer to a voice-recording item), F2 (replaced by a re-submit, so unlinked), F3 (uploaded, never submitted)
		Row f1 = files.create(anna, teacher, RecordingFixtures.webm(300), "audio/webm", old);
		files.answer(anna, annaItem, f1.id());
		files.link(anna, annaItem, f1.id());
		Row f2 = files.create(anna, teacher, RecordingFixtures.webm(300), "audio/webm", old);
		Row f3 = files.create(anna, teacher, RecordingFixtures.webm(300), "audio/webm", old);
		// and Борис's file G1 (linked), Вера's file H1 (linked, then Вера removed from the teacher's students), a library file L of teacher A with no item, all older than the grace of 7 days
		Row g1 = files.create(boris, teacher, RecordingFixtures.webm(300), "audio/webm", old);
		files.answer(boris, borisItem, g1.id());
		files.link(boris, borisItem, g1.id());
		Row h1 = files.create(vera, teacher, RecordingFixtures.webm(300), "audio/webm", old);
		files.answer(vera, veraItem, h1.id());
		files.link(vera, veraItem, h1.id());
		loggedInAs("a@example.com").delete("/api/teacher/students/" + vera).then().statusCode(204);
		Row library = files.createLibrary(teacher, new byte[300], old);
		// and a file U of Anna uploaded now
		Row u = files.create(anna, teacher, RecordingFixtures.webm(300));

		// when a run happens
		Throwable firstFailure = runCatching();
		boolean uAfterFirst = files.rowExists(u.id()) && files.bytesExist(u);
		// and, when the clock has passed 7 days and 1 minute, a second run happens
		advance(GRACE.plusMinutes(1));
		Throwable secondFailure = runCatching();

		// then F1 and G1 keep their rows, bytes and links
		assertNull(firstFailure);
		for (Row kept : List.of(f1, g1)) {
			assertTrue(files.rowExists(kept.id()));
			assertTrue(files.bytesExist(kept));
		}
		assertEquals(2, files.links().size());
		assertEquals(1, files.linkCount(f1.id()));
		assertEquals(1, files.linkCount(g1.id()));
		// and F2, F3, H1 and L are deleted (rows and bytes)
		for (Row gone : List.of(f2, f3, h1, library)) {
			assertFalse(files.rowExists(gone.id()));
			assertFalse(files.bytesExist(gone));
		}
		// and U stays until the grace has passed, and the second run deletes U
		assertTrue(uAfterFirst);
		assertNull(secondFailure);
		assertFalse(files.rowExists(u.id()));
		assertFalse(files.bytesExist(u));
	}

	@Test
	@DisplayName("[media-cleanup/R1-S16] Deleting an answer file frees the student's quota")
	void deletingAnAnswerFileFreesTheStudentsQuota() {
		// given the test limits (student quota 3000 bytes), a student Anna whose answer files hold 3000 bytes, all unlinked and older than the grace
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		Place place = place(teacher);
		UUID anna = student(teacher, place.course(), "Anna", "anna@example.com");
		Instant old = Instant.now(clock).minus(OLD);
		for (int i = 0; i < 3; i++) {
			answerFiles().create(anna, teacher, RecordingFixtures.webm(1000), "audio/webm", old);
		}
		TestClient client = loggedInAs("anna@example.com");
		assertEquals(3000, answerFiles().usedBytes(anna));

		// when a run happens and Anna then uploads a valid WebM of 100 bytes
		Throwable failure = runCatching();
		Response upload = AnswerFiles.upload(client, RecordingFixtures.webm(100));

		// then the upload is 201 and her answer files hold 100 bytes
		assertNull(failure);
		upload.then().statusCode(201);
		assertEquals(100, answerFiles().usedBytes(anna));
	}
}
