package com.teachdash.answers.support;

import java.nio.file.Path;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;

import com.teachdash.media.domain.MediaCleanupService;
import com.teachdash.media.support.AnswerFiles;

/**
 * Base of the tests that answer voice-recording items: a lesson with a voice-recording item open for a student, answer
 * files written directly (the upload endpoint is not available to setup), and the storage root emptied before each test.
 */
public abstract class VoiceAnswersApiTest extends AnswersApiTest {

	protected static final String VOICE_PAYLOAD =
			"{\"prompt\":\"Read the text.\",\"text\":\"The cat sat on the mat.\",\"timeLimitSeconds\":60}";

	@Value("${teachdash.media.dir}")
	private String mediaDir;

	@Autowired
	protected MediaCleanupService cleanup;

	/** A teacher's course with a lesson and a part, and a student of the teacher with the lesson open. */
	public record VoiceOpen(
			UUID teacher,
			UUID course,
			UUID lesson,
			UUID part,
			UUID student) {
	}

	@BeforeEach
	void emptyStorageRoot() {
		files().emptyRoot();
	}

	protected AnswerFiles files() {
		return new AnswerFiles(jdbc, clock, Path.of(mediaDir));
	}

	/** A course of the teacher with a lesson and a part, and a new student of the teacher with the lesson open. */
	protected VoiceOpen openVoiceLesson(
			UUID teacher,
			String courseTitle,
			String instruction,
			String target,
			String studentName,
			String studentEmail) {
		UUID course = createCourse(teacher, courseTitle, instruction, target);
		UUID lesson = createLesson(teacher, course, "Speaking", 1);
		UUID part = createPart(teacher, lesson, "Read aloud", 1);
		UUID student = assignedStudent(teacher, course, studentName, studentEmail);
		createAccess(course, student, lesson);
		return new VoiceOpen(teacher, course, lesson, part, student);
	}

	/** A voice-recording item in the part with the standard payload. */
	protected UUID voiceItem(UUID teacher, UUID part, int position) {
		return createItem(teacher, part, "voice-recording", VOICE_PAYLOAD, position, "Voice " + position);
	}

	/** A second student of the teacher, assigned to the course with the lesson open. */
	protected UUID anotherVoiceStudent(VoiceOpen open, String name, String email) {
		UUID student = assignedStudent(open.teacher(), open.course(), name, email);
		createAccess(open.course(), student, open.lesson());
		return student;
	}

	protected static String mediaBody(Object mediaId) {
		return "{\"mediaId\": \"" + mediaId + "\"}";
	}
}
