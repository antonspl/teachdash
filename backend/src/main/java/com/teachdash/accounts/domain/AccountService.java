package com.teachdash.accounts.domain;

import java.time.Clock;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.validation.BcryptPassword;
import com.teachdash.common.validation.Utf8;

@Service
public class AccountService {

	private static final Logger log = LoggerFactory.getLogger(AccountService.class);

	private final UserRepository users;
	private final PasswordEncoder passwordEncoder;
	private final PasswordLinkService links;
	private final Clock clock;
	private final LoginEmailLimiter emailLimiter;
	private final PasswordChangeLimiter passwordChangeLimiter;
	private final TransactionTemplate transaction;
	private final String dummyHash;

	AccountService(
			UserRepository users,
			PasswordEncoder passwordEncoder,
			PasswordLinkService links,
			Clock clock,
			LoginEmailLimiter emailLimiter,
			PasswordChangeLimiter passwordChangeLimiter,
			PlatformTransactionManager transactionManager) {
		this.users = users;
		this.passwordEncoder = passwordEncoder;
		this.links = links;
		this.clock = clock;
		this.emailLimiter = emailLimiter;
		this.passwordChangeLimiter = passwordChangeLimiter;
		this.transaction = new TransactionTemplate(transactionManager);
		this.dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
	}

	/**
	 * Creates an account without a password and issues its set-password link; joins the caller's
	 * transaction. Callers check for an existing email first, so a duplicate here is a lost race.
	 */
	@Transactional
	public CreatedAccount createPasswordlessUser(Role role, String name, String email, String timeZone,
			String nativeLanguage, UUID issuerId) {
		User user;
		try {
			user = users.save(User.create(
					email,
					name,
					role,
					null,
					timeZone,
					nativeLanguage,
					clock.instant()));
		}
		catch (DuplicateKeyException e) {
			throw ApiException.field(HttpStatus.CONFLICT, "EMAIL_TAKEN", "email");
		}
		return new CreatedAccount(user.getId(), links.issueSetPasswordLink(user.getId(), issuerId));
	}

	/** Creates an account with a ready password hash and no one-time token; joins the caller's transaction. */
	@Transactional
	public User createUserWithPassword(Role role, String name, String email, String timeZone, String nativeLanguage,
			String passwordHash) {
		try {
			return users.save(User.create(
					email,
					name,
					role,
					passwordHash,
					timeZone,
					nativeLanguage,
					clock.instant()));
		}
		catch (DuplicateKeyException e) {
			throw ApiException.field(HttpStatus.CONFLICT, "EMAIL_TAKEN", "email");
		}
	}

	/** Hashes a password; callers do this before opening a transaction. */
	public String hashPassword(String password) {
		return passwordEncoder.encode(password);
	}

	/**
	 * Changes the password if the caller's session version is still current, revokes older
	 * sessions and unused links; returns the user and the new session version. A slot is reserved per user before the
	 * check (429 at the limit); a wrong password keeps it, a correct one resets the counter, any other exit gives it
	 * back. Bcrypt runs before the
	 * transaction starts, so no database connection is held while hashing.
	 */
	public PasswordChanged changePassword(
			UUID id,
			String currentPassword,
			String newPassword,
			int expectedSessionVersion) {
		PasswordChangeLimiter.Reservation reservation = passwordChangeLimiter.reserve(id);
		if (reservation.retryAfterSeconds() > 0) {
			if (reservation.firstHit()) {
				log.info("Rate limit hit: password-change-user");
			}
			throw ApiException.rateLimited(reservation.retryAfterSeconds());
		}
		boolean keepSlot = false;
		try {
			User user = get(id);
			boolean currentPasswordMatches = user.getPasswordHash() != null
					&& matches(currentPassword, user.getPasswordHash());
			if (!currentPasswordMatches) {
				keepSlot = true;
				throw ApiException.field(HttpStatus.BAD_REQUEST, "WRONG_PASSWORD", "currentPassword");
			}
			String newPasswordHash = passwordEncoder.encode(newPassword);
			int newSessionVersion = transaction.execute(status -> {
				int version = users.updatePasswordHashIfSessionCurrent(id, newPasswordHash, expectedSessionVersion)
						.orElseThrow(() -> unauthorized("UNAUTHENTICATED"));
				links.invalidateLinks(id);
				return version;
			});
			keepSlot = true;
			passwordChangeLimiter.reset(id);
			return new PasswordChanged(user, newSessionVersion);
		}
		finally {
			if (!keepSlot) {
				passwordChangeLimiter.release(reservation);
			}
		}
	}

	/**
	 * Reserves a slot at the pair and email limits before any password check; a limit hit gets 429. Otherwise
	 * it runs one password check, so response time does not reveal an account. A wrong password keeps the
	 * slot, a correct one resets the counters, and a deactivated account or an unexpected error gives it back.
	 */
	public User authenticate(String email, String password, String ipKey) {
		LoginEmailLimiter.Reservation reservation = emailLimiter.reserve(email, ipKey);
		if (reservation.retryAfterSeconds() > 0) {
			if (reservation.firstHit()) {
				log.info("Rate limit hit: login-email");
			}
			throw ApiException.rateLimited(reservation.retryAfterSeconds());
		}
		boolean keepSlot = false;
		try {
			User user = users.findByEmailIgnoreCase(email).orElse(null);
			boolean canCheckRealHash = user != null
					&& user.getPasswordHash() != null
					&& !Utf8.exceeds(password, BcryptPassword.MAX_BYTES);
			String hashToCheck = canCheckRealHash ? user.getPasswordHash() : dummyHash;
			boolean passwordMatched = passwordEncoder.matches(password, hashToCheck);
			// The dummy check's result must never count as a match.
			if (!canCheckRealHash || !passwordMatched) {
				keepSlot = true;
				throw unauthorized("INVALID_CREDENTIALS");
			}
			if (!user.isActive()) {
				throw unauthorized("ACCOUNT_DEACTIVATED");
			}
			keepSlot = true;
			emailLimiter.reset(email, ipKey);
			return user;
		}
		finally {
			if (!keepSlot) {
				emailLimiter.release(reservation);
			}
		}
	}

	public User get(UUID id) {
		return users.findById(id).orElseThrow(() -> unauthorized("UNAUTHENTICATED"));
	}

	public User updateProfile(UUID id, String name, String timeZone, String nativeLanguage) {
		return users.updateProfile(id, name, timeZone, nativeLanguage)
				.orElseThrow(() -> unauthorized("UNAUTHENTICATED"));
	}

	private boolean matches(String password, String passwordHash) {
		return !Utf8.exceeds(password, BcryptPassword.MAX_BYTES)
				&& passwordEncoder.matches(password, passwordHash);
	}

	public record PasswordChanged(
			User user,
			int sessionVersion) {
	}

	private static ApiException unauthorized(String code) {
		return new ApiException(HttpStatus.UNAUTHORIZED, code);
	}
}
