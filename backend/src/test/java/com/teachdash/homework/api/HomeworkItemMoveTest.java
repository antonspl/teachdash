package com.teachdash.homework.api;

import static com.teachdash.items.support.MoveRequests.targetBody;
import static com.teachdash.items.support.MoveRequests.path;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

import com.teachdash.homework.support.HomeworkApiTest;
import com.teachdash.support.TestClient;

/** homework R2-S11 and R2-S12: the homework rules when an item is moved (items R10 and R11). */
class HomeworkItemMoveTest extends HomeworkApiTest {

	private static List<String> itemIds(Response response) {
		List<String> ids = new ArrayList<>();
		for (JsonNode item : tree(response).get("items")) {
			ids.add(item.get("itemId").asString());
		}
		return ids;
	}

	@Test
	@DisplayName("[homework/R2-S11] Moving an item to another lesson removes it from the homework, and the remaining homework is read as usual")
	void movingAnItemToAnotherLessonRemovesItFromTheHomework() {
		// given teacher A with the students "Anna" and "Борис" assigned to a course, the lesson "Verbs" open for both holding the gap-fill items "One" and "Два", the lesson "Nouns" with a part, a homework of Anna holding "One" and "Два", a homework of Борис holding only "One", an answered "One" for both, and "Nouns" open for Anna
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID anna = open.student();
		UUID boris = anotherVoiceStudent(open, "Борис", "boris@example.com");
		UUID nouns = createLesson(teacher, open.course(), "Nouns", 2);
		UUID nounsPart = createPart(teacher, nouns, "Nouns part", 1);
		createAccess(open.course(), anna, nouns);
		UUID one = createGapFillItem(teacher, open.part(), "One", 1, 1, gap("went"));
		UUID dva = createGapFillItem(teacher, open.part(), "Два", 2, 1, gap("went"));
		UUID annaHomework = createHomework(teacher, open.course(), anna, one, dva);
		UUID borisHomework = createHomework(teacher, open.course(), boris, one);
		createAnswer(anna, one, "correct", "[\"went\"]");
		createAnswer(boris, one, "correct", "[\"went\"]");
		TestClient client = loggedInAs("a@example.com");

		// when teacher A moves "One" to the part of "Nouns", then reads Anna's homework and Борис's homework, and sends PUT for "One" to Anna's homework while "Nouns" is open for her
		Response move = client.post(path(open.course(), open.lesson(), open.part(), one),
				targetBody(open.course(), nouns, nounsPart, 1));
		Response annaRead = client.get(homeworkPath(open.course(), anna, annaHomework));
		Response borisRead = client.get(homeworkPath(open.course(), boris, borisHomework));
		Response put = client.put(homeworkItemPath(open.course(), anna, annaHomework, one));

		// then the move is 200
		move.then().statusCode(200);
		// and the read of Anna's homework is 200 with "Два" only
		annaRead.then().statusCode(200);
		assertEquals(List.of(dva.toString()), itemIds(annaRead));
		// and the read of Борис's homework is 404 NOT_FOUND
		borisRead.then().statusCode(404)
				.body("code", equalTo("NOT_FOUND"))
				.body("$", not(hasKey("errors")));
		// and the PUT is 200 with "Два" and then "One"
		put.then().statusCode(200);
		assertEquals(List.of(dva.toString(), one.toString()), itemIds(put));
		// and no answer of "One" exists
		assertEquals(0, jdbc.sql("select count(*) from answers where item_id = :item")
				.param("item", one)
				.query(Long.class)
				.single());
	}

	@Test
	@DisplayName("[homework/R2-S12] Moving an item inside one lesson leaves the homework as it is")
	void movingAnItemInsideOneLessonLeavesTheHomeworkAsItIs() {
		// given teacher A with a student assigned to a course, a lesson open for them with the parts "Warm-up" and "Reading", the gap-fill item "One" in "Warm-up", a homework holding only "One" with updated_at at T, and the injected clock moved by one hour
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		VoiceOpen open = openVoiceLesson(teacher, "English B1", "en", "en", "Anna", "anna@example.com");
		UUID reading = createPart(teacher, open.lesson(), "Reading", 2);
		UUID one = createGapFillItem(teacher, open.part(), "One", 1, 1, gap("went"));
		Instant created = Instant.now(clock);
		UUID homework = createHomework(teacher, open.course(), open.student(), one);
		TestClient client = loggedInAs("a@example.com");
		testClock().advance(Duration.ofHours(1));

		// when teacher A moves "One" to "Reading"
		Response move = client.post(path(open.course(), open.lesson(), open.part(), one),
				targetBody(open.course(), open.lesson(), reading, 1));

		// then the move is 200 and the homework exists holding "One" with updated_at T
		move.then().statusCode(200);
		assertEquals(List.of(one), homeworkItemIds(homework));
		assertEquals(created, readHomework(homework).updatedAt());
	}
}
