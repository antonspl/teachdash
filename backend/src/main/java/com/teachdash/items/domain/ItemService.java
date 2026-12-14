package com.teachdash.items.domain;

import java.math.BigInteger;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.teachdash.accounts.persistence.UserRepository;
import com.teachdash.common.ApiException;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.common.LessonContentDeleted;
import com.teachdash.items.persistence.ItemRepository;
import com.teachdash.media.domain.MediaLookup;
import com.teachdash.parts.persistence.PartRepository;

@Service
public class ItemService {

	private final UserRepository users;

	private final PartRepository parts;

	private final ItemRepository items;

	private final ItemTypeRegistry registry;

	private final ItemPayloadValidator validator;

	private final MediaLookup media;

	private final Clock clock;

	private final ApplicationEventPublisher events;

	private final int maxPerPart;

	ItemService(
			UserRepository users,
			PartRepository parts,
			ItemRepository items,
			ItemTypeRegistry registry,
			ItemPayloadValidator validator,
			MediaLookup media,
			Clock clock,
			ApplicationEventPublisher events,
			@Value("${teachdash.items.max-per-part}") int maxPerPart) {
		this.users = users;
		this.parts = parts;
		this.items = items;
		this.registry = registry;
		this.validator = validator;
		this.media = media;
		this.clock = clock;
		this.events = events;
		this.maxPerPart = maxPerPart;
	}

	@Transactional
	public Item create(
			UUID teacherId,
			UUID courseId,
			UUID lessonId,
			UUID partId,
			ItemType<?> type,
			String title,
			String payloadJson,
			List<MediaRef> mediaRefs) {
		lockForWrite(teacherId, courseId, lessonId, partId);
		if (items.countInPart(partId, teacherId) >= maxPerPart) {
			throw new ApiException(HttpStatus.CONFLICT, "ITEM_LIMIT_REACHED");
		}
		requireOwnMedia(teacherId, type.mediaKind(), mediaRefs);
		Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
		UUID id = UUID.randomUUID();
		ItemRepository.Stored stored = items.insertAtEnd(id, teacherId, partId, type.code(), title, payloadJson, now);
		items.replaceMedia(id, mediaIds(mediaRefs));
		return new Item(id, type.code(), stored.title(), stored.payload(), stored.position(), 1, now, now);
	}

	@Transactional
	public Item move(
			UUID teacherId,
			UUID courseId,
			UUID lessonId,
			UUID partId,
			UUID itemId,
			BigInteger requested) {
		lockForWrite(teacherId, courseId, lessonId, partId);
		int old = items.findInPart(itemId, partId, teacherId)
				.orElseThrow(ApiException::notFound)
				.position();
		int count = items.countInPart(partId, teacherId);
		int target = requested.max(BigInteger.ONE).min(BigInteger.valueOf(count)).intValueExact();
		if (target > old) {
			items.shiftRange(partId, teacherId, old + 1, target, -1);
		}
		else if (target < old) {
			items.shiftRange(partId, teacherId, target, old - 1, 1);
		}
		Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
		return items.setPosition(itemId, partId, teacherId, target, now);
	}

	@Transactional
	public void delete(UUID teacherId, UUID courseId, UUID lessonId, UUID partId, UUID itemId) {
		lockForWrite(teacherId, courseId, lessonId, partId);
		int old = items.deleteReturningPosition(itemId, partId, teacherId).orElseThrow(ApiException::notFound);
		items.closeGap(partId, teacherId, old);
		events.publishEvent(new LessonContentDeleted(lessonId));
	}

	private void lockForWrite(UUID teacherId, UUID courseId, UUID lessonId, UUID partId) {
		// The user row is locked first, as in CourseService.rename, to avoid a deadlock.
		// Then course, lesson and part, the same order as PartService extended by the part.
		users.findActiveByIdForUpdate(teacherId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
		if (!parts.lockCourse(courseId, teacherId)) {
			throw ApiException.notFound();
		}
		if (!parts.lockLesson(lessonId, courseId, teacherId)) {
			throw ApiException.notFound();
		}
		if (!items.lockPart(partId, lessonId, teacherId)) {
			throw ApiException.notFound();
		}
	}

	@Transactional(readOnly = true)
	public List<Item> list(UUID teacherId, UUID courseId, UUID lessonId, UUID partId) {
		return items.findByPart(partId, lessonId, courseId, teacherId).orElseThrow(ApiException::notFound);
	}

	@Transactional
	public Item edit(
			UUID teacherId,
			UUID courseId,
			UUID lessonId,
			UUID partId,
			UUID itemId,
			long version,
			String title,
			Map<String, Object> payload) {
		users.findActiveByIdForUpdate(teacherId)
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED"));
		if (!parts.lockCourse(courseId, teacherId)) {
			throw ApiException.notFound();
		}
		if (!parts.lockLesson(lessonId, courseId, teacherId)) {
			throw ApiException.notFound();
		}
		if (!items.lockPart(partId, lessonId, teacherId)) {
			throw ApiException.notFound();
		}
		ItemRepository.Locked locked = items.lockItem(itemId, partId, teacherId)
				.orElseThrow(ApiException::notFound);
		ItemType<?> type = registry.find(locked.type())
				.orElseThrow(() -> new IllegalStateException("Unknown item type: " + locked.type()));
		ItemPayloadValidator.Validated validated = validator.validated(type, payload);
		if (locked.version() != version) {
			throw new ApiException(HttpStatus.CONFLICT, "VERSION_CONFLICT");
		}
		requireOwnMedia(teacherId, type.mediaKind(), validated.mediaRefs());
		Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
		Item updated = items.updatePayload(itemId, partId, teacherId, title, validated.json(), now);
		items.replaceMedia(itemId, mediaIds(validated.mediaRefs()));
		return updated;
	}

	/** Unknown, foreign and files of another kind give one response, so nothing leaks about other teachers' files. */
	private void requireOwnMedia(UUID teacherId, String kind, List<MediaRef> refs) {
		if (kind == null && !refs.isEmpty()) {
			throw new IllegalStateException("Item type has media but no media kind");
		}
		if (refs.isEmpty()) {
			return;
		}
		Set<UUID> own = media.findOwn(teacherId, mediaIds(refs), kind);
		List<FieldErrorDetail> errors = refs.stream()
				.filter(ref -> !own.contains(ref.id()))
				.map(ref -> new FieldErrorDetail("payload." + ref.path(), FieldErrorCodes.INVALID_FORMAT))
				.toList();
		if (!errors.isEmpty()) {
			throw ApiException.fields(errors);
		}
	}

	private static List<UUID> mediaIds(List<MediaRef> refs) {
		return refs.stream().map(MediaRef::id).distinct().toList();
	}
}
