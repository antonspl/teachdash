package com.teachdash.items.domain.reorder;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Random;

import org.springframework.stereotype.Component;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.teachdash.common.FieldErrorCodes;
import com.teachdash.common.FieldErrorDetail;
import com.teachdash.items.domain.AnswerContext;
import com.teachdash.items.domain.AnswerResult;
import com.teachdash.items.domain.AnswerValidation;
import com.teachdash.items.domain.ChoiceAnswerBody;
import com.teachdash.items.domain.ItemType;

import tools.jackson.databind.JsonNode;

@Component
public class ReorderItemType implements ItemType<ReorderPayload> {

	private static final Map<String, Integer> MAX_UNIT_LENGTH_BY_MODE = Map.of(
			"words", 100,
			"sentences", 500,
			"letters", 4);

	private static final int MAX_TOTAL_UNITS = 200;

	private static final int MAX_HINT_LENGTH = 100;

	@Override
	public String code() {
		return "reorder";
	}

	@Override
	public Class<ReorderPayload> payloadClass() {
		return ReorderPayload.class;
	}

	@Override
	public Object studentView(ReorderPayload payload) {
		if (payload == null) {
			throw new IllegalStateException("Cannot build a student view for a corrupt reorder payload");
		}
		if (!isKnownMode(payload.mode())) {
			throw new IllegalStateException("Cannot build a student view for a reorder payload with an invalid mode");
		}
		if (payload.entries() == null) {
			throw new IllegalStateException("Cannot build a student view for a reorder payload without entries");
		}
		List<StudentEntry> entries = new ArrayList<>();
		for (ReorderEntry entry : payload.entries()) {
			requireComplete(entry);
			entries.add(new StudentEntry(shuffled(entry.units()), entry.hint()));
		}
		return new StudentView(payload.mode(), entries);
	}

	private void requireComplete(ReorderEntry entry) {
		if (entry == null
				|| entry.units() == null
				|| entry.units().stream().anyMatch(Objects::isNull)
				|| !hasTwoDistinctUnits(entry.units())) {
			throw new IllegalStateException("Cannot build a student view for an incomplete reorder entry");
		}
	}

	private boolean isKnownMode(String mode) {
		return mode != null && MAX_UNIT_LENGTH_BY_MODE.containsKey(mode);
	}

	private boolean hasTwoDistinctUnits(List<String> units) {
		return new HashSet<>(units).size() >= ReorderEntry.MIN_UNITS;
	}

	/**
	 * The seed comes from the sorted units, so the view is the same for every stored order and does not reveal the
	 * correct order. A chance match of the correct order is accepted.
	 */
	private List<String> shuffled(List<String> units) {
		List<String> sorted = new ArrayList<>(units);
		Collections.sort(sorted);
		long seed = String.join("\u0000", sorted).hashCode();
		Collections.shuffle(sorted, new Random(seed));
		return sorted;
	}

	@Override
	public List<FieldErrorDetail> extraChecks(ReorderPayload payload) {
		List<FieldErrorDetail> errors = new ArrayList<>();
		Integer maxUnitLength = checkMode(payload.mode(), errors);
		int totalUnits = 0;
		for (int i = 0; i < payload.entries().size(); i++) {
			ReorderEntry entry = payload.entries().get(i);
			String path = "entries[" + i + "]";
			if (entry == null) {
				errors.add(new FieldErrorDetail(path, FieldErrorCodes.REQUIRED));
				continue;
			}
			totalUnits += entry.units().size();
			checkUnits(entry.units(), path + ".units", maxUnitLength, errors);
			checkHint(entry.hint(), path + ".hint", errors);
		}
		if (totalUnits > MAX_TOTAL_UNITS) {
			errors.add(new FieldErrorDetail("entries", FieldErrorCodes.TOO_LONG));
		}
		return errors;
	}

	/** Returns the unit length limit of the mode, or null when the mode is not valid. */
	private Integer checkMode(String mode, List<FieldErrorDetail> errors) {
		if (mode == null || mode.isBlank()) {
			errors.add(new FieldErrorDetail("mode", FieldErrorCodes.REQUIRED));
			return null;
		}
		if (!isKnownMode(mode)) {
			errors.add(new FieldErrorDetail("mode", FieldErrorCodes.INVALID_FORMAT));
			return null;
		}
		return MAX_UNIT_LENGTH_BY_MODE.get(mode);
	}

	/** The distinct-unit rule is skipped for an entry with a unit that has its own error. */
	private void checkUnits(List<String> units, String path, Integer maxUnitLength, List<FieldErrorDetail> errors) {
		boolean unitHasError = false;
		for (int j = 0; j < units.size(); j++) {
			String unit = units.get(j);
			String unitPath = path + "[" + j + "]";
			if (unit == null || unit.isBlank()) {
				errors.add(new FieldErrorDetail(unitPath, FieldErrorCodes.REQUIRED));
				unitHasError = true;
			}
			else if (maxUnitLength != null && unit.length() > maxUnitLength) {
				errors.add(new FieldErrorDetail(unitPath, FieldErrorCodes.TOO_LONG));
				unitHasError = true;
			}
		}
		if (!unitHasError && !hasTwoDistinctUnits(units)) {
			errors.add(new FieldErrorDetail(path, FieldErrorCodes.INVALID_FORMAT));
		}
	}

	private void checkHint(String hint, String path, List<FieldErrorDetail> errors) {
		if (hint == null) {
			return;
		}
		if (hint.isBlank()) {
			errors.add(new FieldErrorDetail(path, FieldErrorCodes.REQUIRED));
		}
		else if (hint.length() > MAX_HINT_LENGTH) {
			errors.add(new FieldErrorDetail(path, FieldErrorCodes.TOO_LONG));
		}
	}

	@Override
	public boolean answerable() {
		return true;
	}

	@Override
	public boolean autoChecked() {
		return true;
	}

	@Override
	public AnswerValidation validateAnswer(ReorderPayload payload, JsonNode body, AnswerContext context) {
		List<ReorderEntry> entries = storedEntries(payload);
		return ChoiceAnswerBody.validate(body, entries.size(),
				(unit, element) -> entryError(entries.get(unit).units(), element));
	}

	/** The order is type, length, multiset. */
	private String entryError(List<String> units, JsonNode element) {
		if (!element.isArray() || !isAllStrings(element)) {
			return FieldErrorCodes.INVALID_TYPE;
		}
		if (element.size() < units.size()) {
			return FieldErrorCodes.TOO_SHORT;
		}
		if (element.size() > units.size()) {
			return FieldErrorCodes.TOO_LONG;
		}
		return sortedTexts(element).equals(sorted(units)) ? null : FieldErrorCodes.INVALID_FORMAT;
	}

	private boolean isAllStrings(JsonNode array) {
		for (JsonNode word : array) {
			if (!word.isString()) {
				return false;
			}
		}
		return true;
	}

	private List<String> sortedTexts(JsonNode array) {
		List<String> texts = new ArrayList<>();
		array.forEach(word -> texts.add(word.asString()));
		Collections.sort(texts);
		return texts;
	}

	private List<String> sorted(List<String> units) {
		List<String> copy = new ArrayList<>(units);
		Collections.sort(copy);
		return copy;
	}

	@Override
	public AnswerResult check(ReorderPayload payload, JsonNode answer, AnswerContext context) {
		return ChoiceAnswerBody.overall(marks(payload, answer, context));
	}

	@Override
	public List<AnswerResult> marks(ReorderPayload payload, JsonNode answer, AnswerContext context) {
		List<ReorderEntry> entries = storedEntries(payload);
		requireList(answer);
		List<AnswerResult> marks = new ArrayList<>();
		for (int i = 0; i < entries.size(); i++) {
			JsonNode given = ChoiceAnswerBody.element(answer, i);
			boolean correct = given != null && matches(entries.get(i).units(), given);
			marks.add(correct ? AnswerResult.CORRECT : AnswerResult.WRONG);
		}
		return marks;
	}

	private boolean matches(List<String> units, JsonNode given) {
		if (!given.isArray() || given.size() != units.size()) {
			return false;
		}
		for (int i = 0; i < units.size(); i++) {
			JsonNode word = given.get(i);
			if (!word.isString() || !word.asString().equals(units.get(i))) {
				return false;
			}
		}
		return true;
	}

	@Override
	public List<List<String>> acceptedAnswers(ReorderPayload payload, JsonNode answer) {
		List<ReorderEntry> entries = storedEntries(payload);
		requireList(answer);
		return entries.stream()
				.map(entry -> List.copyOf(entry.units()))
				.toList();
	}

	/** The entries of a stored payload; a payload that the validation would have refused is corrupt. */
	private List<ReorderEntry> storedEntries(ReorderPayload payload) {
		if (payload == null || payload.entries() == null
				|| payload.entries().isEmpty()
				|| payload.entries().size() > ReorderPayload.MAX_ENTRIES) {
			throw corruptStored();
		}
		for (ReorderEntry entry : payload.entries()) {
			if (entry == null || entry.units() == null
					|| entry.units().size() < ReorderEntry.MIN_UNITS
					|| entry.units().size() > ReorderEntry.MAX_UNITS
					|| entry.units().stream().anyMatch(Objects::isNull)) {
				throw corruptStored();
			}
		}
		return payload.entries();
	}

	private void requireList(JsonNode answer) {
		if (answer == null || !answer.isArray()) {
			throw corruptStored();
		}
	}

	private IllegalStateException corruptStored() {
		return new IllegalStateException("Corrupt stored reorder payload or answer");
	}

	record StudentView(
			String mode,
			List<StudentEntry> entries) {
	}

	record StudentEntry(
			List<String> units,
			@JsonInclude(JsonInclude.Include.NON_NULL) String hint) {
	}
}
