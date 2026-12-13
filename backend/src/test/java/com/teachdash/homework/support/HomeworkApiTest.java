package com.teachdash.homework.support;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;

import com.teachdash.answers.support.AnswersReadApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/**
 * Base of the homework tests. Homework, their items, access rows and answers are created directly with any status, so
 * setup never depends on the homework endpoints; the paths and the reads of the stored rows are here too.
 */
public abstract class HomeworkApiTest extends AnswersReadApiTest {

	/** A homework row as stored. */
	public record HomeworkRow(
			UUID id,
			UUID teacherId,
			UUID courseId,
			UUID studentId,
			String title,
			String instruction,
			LocalDate dueDate,
			String status,
			Instant createdAt,
			Instant updatedAt,
			Instant sentAt,
			Instant completedAt,
			String reviewComment,
			Instant reviewCommentAt) {
	}

	/** A homework item row as stored. */
	public record HomeworkItemRow(
			UUID homeworkId,
			UUID itemId,
			int position,
			String state) {
	}

	protected static final Set<String> HOMEWORK_KEYS = Set.of("id", "title", "instruction", "dueDate", "status",
			"createdAt", "sentAt", "completedAt", "reviewComment", "reviewCommentAt", "items");

	protected static final Set<String> HOMEWORK_ITEM_KEYS = Set.of("itemId", "lessonId", "lessonTitle", "type", "title",
			"state");

	protected static final Set<String> HOMEWORK_LIST_KEYS = Set.of("id", "title", "dueDate", "status", "itemCount",
			"createdAt");

	protected static String homeworkPath(Object courseId, Object studentId) {
		return "/api/teacher/courses/" + courseId + "/students/" + studentId + "/homework";
	}

	protected static String homeworkPath(Object courseId, Object studentId, Object homeworkId) {
		return homeworkPath(courseId, studentId) + "/" + homeworkId;
	}

	protected static String homeworkItemPath(Object courseId, Object studentId, Object homeworkId, Object itemId) {
		return homeworkPath(courseId, studentId, homeworkId) + "/items/" + itemId;
	}

	/** Sends the JSON text as UTF-8 bytes exactly as given. */
	protected static Response postJson(TestClient client, String path, String json) {
		return client.post(path, json.getBytes(StandardCharsets.UTF_8));
	}

	protected static Response patchJson(TestClient client, String path, String json) {
		return client.patch(path, json.getBytes(StandardCharsets.UTF_8));
	}

	/** A homework with status new, no title, instruction or due date, created now, holding the items in order. */
	protected UUID createHomework(UUID teacher, UUID course, UUID student, UUID... items) {
		return createHomework(teacher, course, student, null, null, null, "new", Instant.now(clock), items);
	}

	/** A homework with the given status, created at the given time (updated_at equals it), holding the items in order. */
	protected UUID createHomework(
			UUID teacher,
			UUID course,
			UUID student,
			String title,
			String instruction,
			String dueDate,
			String status,
			Instant createdAt,
			UUID... items) {
		return createHomework(UUID.randomUUID(), teacher, course, student, title, instruction, dueDate, status,
				createdAt, items);
	}

	/** As above with the given id, for tests that order ties by id. */
	protected UUID createHomework(
			UUID id,
			UUID teacher,
			UUID course,
			UUID student,
			String title,
			String instruction,
			String dueDate,
			String status,
			Instant createdAt,
			UUID... items) {
		jdbc.sql("""
				insert into homework (id, teacher_id, course_id, student_id, title, instruction, due_date, status,
				                      created_at, updated_at)
				values (:id, :teacher, :course, :student, :title, :instruction, cast(:dueDate as date), :status,
				        :created, :created)
				""")
				.param("id", id)
				.param("teacher", teacher)
				.param("course", course)
				.param("student", student)
				.param("title", title)
				.param("instruction", instruction)
				.param("dueDate", dueDate)
				.param("status", status)
				.param("created", Timestamp.from(createdAt))
				.update();
		for (int i = 0; i < items.length; i++) {
			addHomeworkItem(id, items[i], i + 1, "todo");
		}
		return id;
	}

	/** Inserts an item row of a homework directly with the given position and state. */
	protected void addHomeworkItem(UUID homework, UUID item, int position, String state) {
		jdbc.sql("""
				insert into homework_items (homework_id, item_id, position, state)
				values (:homework, :item, :position, :state)
				""")
				.param("homework", homework)
				.param("item", item)
				.param("position", position)
				.param("state", state)
				.update();
	}

	protected void setReviewComment(UUID homework, String comment, Instant at) {
		jdbc.sql("update homework set review_comment = :comment, review_comment_at = :at where id = :id")
				.param("comment", comment)
				.param("at", Timestamp.from(at))
				.param("id", homework)
				.update();
	}

	protected void setUpdatedAt(UUID homework, Instant at) {
		jdbc.sql("update homework set updated_at = :at where id = :id")
				.param("at", Timestamp.from(at))
				.param("id", homework)
				.update();
	}

	/** Every homework row, ordered by creation time then id. */
	protected List<HomeworkRow> readAllHomework() {
		return jdbc.sql("""
				select id, teacher_id, course_id, student_id, title, instruction, due_date, status, created_at,
				       updated_at, sent_at, completed_at, review_comment, review_comment_at
				from homework order by created_at, id
				""")
				.query((rs, i) -> new HomeworkRow(
						rs.getObject("id", UUID.class),
						rs.getObject("teacher_id", UUID.class),
						rs.getObject("course_id", UUID.class),
						rs.getObject("student_id", UUID.class),
						rs.getString("title"),
						rs.getString("instruction"),
						rs.getObject("due_date", LocalDate.class),
						rs.getString("status"),
						instant(rs.getTimestamp("created_at")),
						instant(rs.getTimestamp("updated_at")),
						instant(rs.getTimestamp("sent_at")),
						instant(rs.getTimestamp("completed_at")),
						rs.getString("review_comment"),
						instant(rs.getTimestamp("review_comment_at"))))
				.list();
	}

	/** The homework row, or null when it does not exist. */
	protected HomeworkRow readHomework(UUID id) {
		return readAllHomework().stream().filter(row -> row.id().equals(id)).findFirst().orElse(null);
	}

	/** The item rows of the homework ordered by position. */
	protected List<HomeworkItemRow> readHomeworkItems(UUID homework) {
		return jdbc.sql("""
				select homework_id, item_id, position, state from homework_items
				where homework_id = :id order by position, item_id
				""")
				.param("id", homework)
				.query((rs, i) -> new HomeworkItemRow(
						rs.getObject("homework_id", UUID.class),
						rs.getObject("item_id", UUID.class),
						rs.getInt("position"),
						rs.getString("state")))
				.list();
	}

	/** The item ids of the homework in position order. */
	protected List<UUID> homeworkItemIds(UUID homework) {
		return readHomeworkItems(homework).stream().map(HomeworkItemRow::itemId).toList();
	}

	/** Every homework item row of the database, for comparing before and after. */
	protected List<HomeworkItemRow> readAllHomeworkItems() {
		List<HomeworkItemRow> rows = new ArrayList<>();
		for (HomeworkRow homework : readAllHomework()) {
			rows.addAll(readHomeworkItems(homework.id()));
		}
		return rows;
	}

	protected long countHomework() {
		return countRows("homework");
	}

	protected long countHomeworkItems() {
		return countRows("homework_items");
	}

	protected static Instant instantOf(JsonNode node) {
		return Instant.parse(node.asString());
	}

	/** The property names of an object node, sorted. */
	protected static Set<String> keysOf(JsonNode node) {
		Set<String> keys = new TreeSet<>();
		node.propertyNames().forEach(keys::add);
		return keys;
	}

	private static Instant instant(Timestamp timestamp) {
		return timestamp == null ? null : timestamp.toInstant();
	}
}
