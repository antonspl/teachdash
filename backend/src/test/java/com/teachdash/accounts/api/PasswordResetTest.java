package com.teachdash.accounts.api;

import static org.hamcrest.Matchers.emptyOrNullString;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.accounts.support.SameThreadResetTest;
import com.teachdash.jobs.support.JobRows;
import com.teachdash.mail.domain.MailMessage;

import io.restassured.response.Response;

/** R18 (S1-S9): the mailed reset link of a forgotten password. */
class PasswordResetTest extends SameThreadResetTest {

	@Test
	@DisplayName("[accounts/R18-S1] Known, unknown and deactivated addresses get the same answer")
	void knownUnknownAndDeactivatedGetTheSameAnswer() {
		// given smtp mode, an active teacher with a password, a deactivated teacher with a password and an unknown address
		String known = address("anna.r18s1");
		String deactivated = address("bea.r18s1");
		String unknown = address("cora.r18s1");
		createTeacher(known, "old-password-1");
		createUser("TEACHER", "Bea", deactivated, "old-password-2", false);
		var visitor = newClient();

		// when the visitor requests a password reset for each of the three addresses
		Response forKnown = requestReset(visitor, known);
		Response forDeactivated = requestReset(visitor, deactivated);
		Response forUnknown = requestReset(visitor, unknown);

		// then all three responses are 202 with the same headers apart from Date and an empty body
		forKnown.then().statusCode(202).body(emptyOrNullString());
		forDeactivated.then().statusCode(202).body(emptyOrNullString());
		forUnknown.then().statusCode(202).body(emptyOrNullString());
		assertEquals(headersWithoutDate(forKnown), headersWithoutDate(forDeactivated));
		assertEquals(headersWithoutDate(forKnown), headersWithoutDate(forUnknown));
	}

	@Test
	@DisplayName("[accounts/R18-S2] The mail carries an English reset link")
	void theMailCarriesAnEnglishResetLink() {
		// given smtp mode and an active teacher with a password and the native language "en"
		String email = "anna.r18s2@example.com";
		createTeacher(email, "old-password-1", "en");

		// when a visitor requests a password reset for that address and the worker runs due jobs
		Response response = requestReset(newClient(), email);
		List<JobRows.Row> queued = jobsFor(email);
		worker.runDue();

		// then the response is 202 with an empty body
		response.then().statusCode(202).body(emptyOrNullString());
		// and one reset-password mail goes to that address with an English text and a link with the base URL
		assertEquals(1, queued.size());
		assertEquals("reset-password", queued.get(0).payload().path("template").asString());
		assertEquals(1, sender.sentTo(email).size());
		MailMessage mail = sender.sentTo(email).get(0);
		assertFalse(hasCyrillic(mail.subject() + mail.body()));
		assertTrue(linkIn(mail).startsWith(SET_PASSWORD_PREFIX), mail.body());
	}

	@Test
	@DisplayName("[accounts/R18-S3] A Russian-speaking account gets the Russian text")
	void aRussianSpeakingAccountGetsTheRussianText() {
		// given smtp mode and an active student with a password and the native language "ru"
		String email = address("student.r18s3");
		createStudent(email, "old-password-1", "ru");

		// when a visitor requests a password reset for the student's address and the worker runs due jobs
		requestReset(newClient(), email);
		worker.runDue();

		// then the mail's subject and body are in Russian and carry a set-password link
		assertEquals(1, sender.sentTo(email).size());
		MailMessage mail = sender.sentTo(email).get(0);
		assertTrue(hasCyrillic(mail.subject()), mail.subject());
		assertTrue(hasCyrillic(mail.body()), mail.body());
		assertTrue(linkIn(mail).startsWith(SET_PASSWORD_PREFIX), mail.body());
	}

	@Test
	@DisplayName("[accounts/R18-S4] The mailed link sets a new password")
	void theMailedLinkSetsANewPassword() {
		// given smtp mode and an active teacher with the password "old-password-1"
		String email = address("anna.r18s4");
		createTeacher(email, "old-password-1");

		// when a visitor requests a password reset, the worker runs due jobs, and the mailed link sets "reset-password-1"
		requestReset(newClient(), email);
		worker.runDue();
		Response used = setPassword(linkOfMail(email, 0), "reset-password-1");

		// then the use is 200 and the teacher logs in with "reset-password-1" and not with "old-password-1"
		used.then().statusCode(200);
		newClient().login(email, "reset-password-1").then().statusCode(200);
		newClient().login(email, "old-password-1").then().statusCode(401);
	}

	@Test
	@DisplayName("[accounts/R18-S5] A repeat request voids the earlier self-requested link only")
	void aRepeatRequestVoidsTheEarlierSelfRequestedLinkOnly() {
		// given smtp mode, an active teacher with a password and an unused link issued by an admin
		String email = address("anna.r18s5");
		UUID adminId = createAdmin(address("admin.r18s5"), "admin-password-1");
		UUID teacherId = createTeacher(email, "old-password-1");
		String adminLink = createToken(teacherId, "RESET_PASSWORD", false, adminId);
		var visitor = newClient();

		// when the visitor requests a reset twice with the worker running after each, then the links are checked and used
		requestReset(visitor, email);
		worker.runDue();
		testClock().advance(Duration.ofSeconds(1));
		requestReset(visitor, email);
		worker.runDue();
		var adminCheck = newClient().post("/api/password-links/check", Map.of("token", adminLink));
		String first = linkOfMail(email, 0);
		String second = linkOfMail(email, 1);
		var secondUse = setPassword(second, "second-password-1");
		var firstUse = setPassword(first, "first-password-1");

		// then two mails are sent and the admin-issued link is valid
		assertEquals(2, sender.sentTo(email).size());
		assertNotEquals(first, second);
		adminCheck.then().statusCode(204);
		// and the second link sets a password and the first gets 410 LINK_INVALID
		secondUse.then().statusCode(200);
		firstUse.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
	}

	@Test
	@DisplayName("[accounts/R18-S6] An account without a password and the admin account get a link")
	void anAccountWithoutAPasswordAndTheAdminGetALink() {
		// given smtp mode, an active teacher who never set a password and the admin account
		String teacherEmail = address("anna.r18s6");
		String adminEmail = address("admin.r18s6");
		createTeacher(teacherEmail, null);
		createAdmin(adminEmail, "admin-password-1");
		var visitor = newClient();

		// when a visitor requests a reset for each address and the worker runs due jobs
		Response forTeacher = requestReset(visitor, teacherEmail);
		Response forAdmin = requestReset(visitor, adminEmail);
		worker.runDue();
		String adminFirst = linkOfMail(adminEmail, 0);
		testClock().advance(Duration.ofSeconds(1));
		requestReset(visitor, adminEmail);
		worker.runDue();
		var adminFirstUse = setPassword(adminFirst, "admin-first-1");
		var adminSecondUse = setPassword(linkOfMail(adminEmail, 1), "admin-second-1");
		var teacherUse = setPassword(linkOfMail(teacherEmail, 0), "teacher-new-1");

		// then both responses are 202 with an empty body and one mail goes to the teacher
		forTeacher.then().statusCode(202).body(emptyOrNullString());
		forAdmin.then().statusCode(202).body(emptyOrNullString());
		assertEquals(1, sender.sentTo(teacherEmail).size());
		// and the teacher's link sets a password
		teacherUse.then().statusCode(200);
		// and the admin's mail is in English
		MailMessage adminMail = sender.sentTo(adminEmail).get(0);
		assertFalse(hasCyrillic(adminMail.subject() + adminMail.body()));
		// and the second request by the admin voided the earlier unused link
		assertEquals(2, sender.sentTo(adminEmail).size());
		adminFirstUse.then().statusCode(410).body("code", equalTo("LINK_INVALID"));
		adminSecondUse.then().statusCode(200);
	}

	@Test
	@DisplayName("[accounts/R18-S7] A student removed by a teacher still gets a link while the account is active")
	void aRemovedStudentStillGetsALink() {
		// given smtp mode and an active student with a password whose teacher removed them from the list
		String email = address("student.r18s7");
		UUID teacherId = createTeacher(address("anna.r18s7"), "teacher-password-1");
		UUID studentId = createStudent(email, "student-password-1");
		assignStudent(teacherId, studentId);
		jdbc.sql("delete from teacher_students where student_id = :id").param("id", studentId).update();

		// when a visitor requests a password reset for the student's address and the worker runs due jobs
		Response response = requestReset(newClient(), email);
		worker.runDue();

		// then the response is 202 and one reset mail goes to the student's address
		response.then().statusCode(202);
		assertEquals(1, sender.sentTo(email).size());
	}

	@Test
	@DisplayName("[accounts/R18-S8] Deactivated and unknown addresses store and mail nothing")
	void deactivatedAndUnknownAddressesStoreAndMailNothing() {
		// given smtp mode, a deactivated teacher with a password and an unknown address
		String deactivated = address("anna.r18s8");
		String unknown = address("bea.r18s8");
		UUID teacherId = createUser("TEACHER", "Anna", deactivated, "old-password-1", false);
		var visitor = newClient();

		// when a visitor requests a password reset for each and the worker runs due jobs
		Response forDeactivated = requestReset(visitor, deactivated);
		Response forUnknown = requestReset(visitor, unknown);
		worker.runDue();

		// then both responses are 202
		forDeactivated.then().statusCode(202);
		forUnknown.then().statusCode(202);
		// and no link is stored for the teacher, no mail.send job exists for either address and no mail is sent
		assertEquals(0, tokenCount(teacherId));
		assertTrue(jobsFor(deactivated).isEmpty());
		assertTrue(jobsFor(unknown).isEmpty());
		assertTrue(mailJobs().isEmpty());
		assertEquals(0, sender.calls());
	}

	@Test
	@DisplayName("[accounts/R18-S9] The address is matched in its normalised form")
	void theAddressIsMatchedInItsNormalisedForm() {
		// given smtp mode and an active teacher "anna.r18s9@example.com" with a password
		String email = "anna.r18s9@example.com";
		createTeacher(email, "old-password-1");

		// when a visitor requests a password reset for " Anna.R18S9@Example.com " and the worker runs due jobs
		Response response = requestReset(newClient(), " Anna.R18S9@Example.com ");
		worker.runDue();

		// then the response is 202 and one mail goes to "anna.r18s9@example.com"
		response.then().statusCode(202);
		assertEquals(1, sender.sentTo(email).size());
	}
}
