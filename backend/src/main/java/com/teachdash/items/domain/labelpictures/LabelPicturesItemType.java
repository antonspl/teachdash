package com.teachdash.items.domain.labelpictures;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Random;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.common.validation.CanonicalUuidValidator;
import com.teachdash.items.domain.ItemType;
import com.teachdash.items.domain.MediaRef;
import com.teachdash.media.domain.MediaSniffer;

@Component
public class LabelPicturesItemType implements ItemType<LabelPicturesPayload> {

	private static final String CORRUPT = "Corrupt label-pictures payload";

	private static final Set<String> MODES = Set.of(LabelPicturesPayload.MODE_PICK, LabelPicturesPayload.MODE_DRAG, LabelPicturesPayload.MODE_TYPE);

	@Override
	public String code() {
		return "label-pictures";
	}

	@Override
	public Class<LabelPicturesPayload> payloadClass() {
		return LabelPicturesPayload.class;
	}

	@Override
	public Object studentView(LabelPicturesPayload payload) {
		requireComplete(payload);
		List<StudentPicture> pictures = new ArrayList<>();
		for (LabelPicture picture : payload.pictures()) {
			pictures.add(new StudentPicture("/api/media/" + parsedMediaId(picture), picture.alt()));
		}
		List<String> labels = LabelPicturesPayload.MODE_TYPE.equals(payload.mode()) ? null : shuffledLabels(payload);
		return new LabelPicturesStudentView(payload.mode(), pictures, labels);
	}

	/** The seed depends only on the sorted combined labels, so it reveals neither the pairing nor the extras. */
	private List<String> shuffledLabels(LabelPicturesPayload payload) {
		List<String> labels = new ArrayList<>();
		payload.pictures().forEach(picture -> labels.add(picture.label()));
		if (payload.extraLabels() != null) {
			labels.addAll(payload.extraLabels());
		}
		Collections.sort(labels);
		long seed = String.join("\u0000", labels).hashCode();
		Collections.shuffle(labels, new Random(seed));
		return labels;
	}

	private void requireComplete(LabelPicturesPayload payload) {
		if (payload == null || payload.mode() == null || !MODES.contains(payload.mode())
				|| payload.pictures() == null) {
			throw new IllegalStateException(CORRUPT);
		}
		for (LabelPicture picture : payload.pictures()) {
			if (picture == null || picture.label() == null) {
				throw new IllegalStateException(CORRUPT);
			}
			parsedMediaId(picture);
		}
		if (payload.extraLabels() != null && payload.extraLabels().stream().anyMatch(Objects::isNull)) {
			throw new IllegalStateException(CORRUPT);
		}
	}

	private static UUID parsedMediaId(LabelPicture picture) {
		if (picture.mediaId() == null) {
			throw new IllegalStateException(CORRUPT);
		}
		return CanonicalUuidValidator.parse(picture.mediaId())
				.orElseThrow(() -> new IllegalStateException(CORRUPT));
	}

	@Override
	public List<FieldErrorDetail> extraChecks(LabelPicturesPayload payload) {
		List<FieldErrorDetail> errors = new ArrayList<>();
		boolean hasExtras = payload.extraLabels() != null;
		if (hasExtras && !payload.extraLabels().isEmpty() && LabelPicturesPayload.MODE_TYPE.equals(payload.mode())) {
			errors.add(new FieldErrorDetail("extraLabels", FieldErrorCodes.INVALID_FORMAT));
		}
		Set<String> seenLabels = new HashSet<>();
		Set<String> seenMediaIds = new HashSet<>();
		for (int i = 0; i < payload.pictures().size(); i++) {
			LabelPicture picture = payload.pictures().get(i);
			String path = "pictures[" + i + "]";
			if (!seenLabels.add(picture.label())) {
				errors.add(new FieldErrorDetail(path + ".label", FieldErrorCodes.INVALID_FORMAT));
			}
			if (!seenMediaIds.add(picture.mediaId())) {
				errors.add(new FieldErrorDetail(path + ".mediaId", FieldErrorCodes.INVALID_FORMAT));
			}
		}
		if (hasExtras) {
			Set<String> seenExtras = new HashSet<>();
			for (int i = 0; i < payload.extraLabels().size(); i++) {
				String extra = payload.extraLabels().get(i);
				if (seenLabels.contains(extra) || !seenExtras.add(extra)) {
					errors.add(new FieldErrorDetail("extraLabels[" + i + "]", FieldErrorCodes.INVALID_FORMAT));
				}
			}
		}
		return errors;
	}

	@Override
	public List<MediaRef> mediaRefs(LabelPicturesPayload payload) {
		List<MediaRef> refs = new ArrayList<>();
		for (int i = 0; i < payload.pictures().size(); i++) {
			refs.add(new MediaRef("pictures[" + i + "].mediaId", parsedMediaId(payload.pictures().get(i))));
		}
		return refs;
	}

	@Override
	public String mediaKind() {
		return MediaSniffer.IMAGE;
	}
}
