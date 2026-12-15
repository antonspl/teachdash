package com.teachdash.answers.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;

import com.teachdash.accounts.domain.User;
import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.answers.persistence.AnswerRepository;
import com.teachdash.courses.persistence.CourseRepository;
import com.teachdash.items.domain.ItemTypeRegistry;
import com.teachdash.media.domain.AnswerMediaService;

/** The events of a reset: a lesson reset publishes one AnswerReset per deleted answer. */
class AnswerResetServiceTest {

	private final UUID teacher = UUID.randomUUID();

	private final UUID course = UUID.randomUUID();

	private final UUID student = UUID.randomUUID();

	private final UUID lesson = UUID.randomUUID();

	private final AnswerRepository answers = mock(AnswerRepository.class);

	private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);

	private AnswerResetService service;

	@BeforeEach
	void setUp() {
		UserRepository users = mock(UserRepository.class);
		CourseRepository courses = mock(CourseRepository.class);
		when(users.findActiveByIdForUpdate(teacher)).thenReturn(Optional.of(mock(User.class)));
		when(courses.lockCourse(course, teacher)).thenReturn(true);
		when(answers.lockAssignment(student, course)).thenReturn(true);
		when(answers.lessonInCourse(course, lesson)).thenReturn(true);
		service = new AnswerResetService(users, courses, answers, mock(ItemTypeRegistry.class),
				mock(AnswerMediaService.class), events);
	}

	private List<AnswerReset> publishedResets() {
		ArgumentCaptor<Object> published = ArgumentCaptor.forClass(Object.class);
		verify(events, org.mockito.Mockito.atLeast(0)).publishEvent(published.capture());
		return published.getAllValues().stream()
				.filter(AnswerReset.class::isInstance)
				.map(AnswerReset.class::cast)
				.toList();
	}

	@Test
	@DisplayName("A lesson reset publishes one AnswerReset per deleted answer")
	void lessonResetPublishesOneAnswerResetPerDeletedAnswer() {
		// given a student with stored answers of two items of the lesson
		UUID first = UUID.randomUUID();
		UUID second = UUID.randomUUID();
		when(answers.findAnsweredItemIdsOfLesson(student, lesson)).thenReturn(List.of(first, second));

		// when the teacher resets the whole lesson
		service.resetLesson(teacher, course, student, lesson);

		// then one AnswerReset per deleted answer is published, with the student, the lesson and the item
		assertEquals(List.of(new AnswerReset(student, lesson, first), new AnswerReset(student, lesson, second)),
				publishedResets());
	}

	@Test
	@DisplayName("A lesson reset with no stored answers publishes no AnswerReset")
	void lessonResetWithoutAnswersPublishesNoAnswerReset() {
		// given a student with no stored answers in the lesson
		when(answers.findAnsweredItemIdsOfLesson(student, lesson)).thenReturn(List.of());

		// when the teacher resets the whole lesson
		service.resetLesson(teacher, course, student, lesson);

		// then nothing is published
		verify(events, never()).publishEvent(any(Object.class));
	}
}
