package com.teachdash.items.domain.normalise;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The registry of rules. The order of the text rules here is the order they run in,
 * whatever the order in the configuration.
 */
public class NormalisationRules {

	public static final String YO_FOLD = "yo-fold";
	public static final String STRIP_STRESS = "strip-stress";
	/** A switch read by the decimal step, not a text step. */
	public static final String DECIMAL_COMMA = "decimal-comma";

	private static final NormalisationRules STANDARD = standard();

	private final Map<String, NormalisationRule> textRules;

	public NormalisationRules(LinkedHashMap<String, NormalisationRule> textRules) {
		this.textRules = new LinkedHashMap<>(textRules);
	}

	public static NormalisationRules standard() {
		LinkedHashMap<String, NormalisationRule> rules = new LinkedHashMap<>();
		// Stress first: removing it lets the NFC pass after the rule compose е + diaeresis into ё for yo-fold.
		rules.put(STRIP_STRESS, text -> text.replace("́", ""));
		rules.put(YO_FOLD, NormalisationRules::foldYo);
		return new NormalisationRules(rules);
	}

	/** Maps ё to е, then drops every diaeresis in the run of combining marks after an е, keeping the other marks. */
	private static String foldYo(String text) {
		StringBuilder result = new StringBuilder(text.length());
		boolean afterE = false;
		for (int i = 0; i < text.length(); i++) {
			char c = text.charAt(i);
			if (c == 'ё') {
				c = 'е';
			}
			else if (c == 'Ё') {
				c = 'Е';
			}
			if (c == 'е' || c == 'Е') {
				afterE = true;
			}
			else if (Character.getType(c) != Character.NON_SPACING_MARK) {
				afterE = false;
			}
			else if (afterE && c == '\u0308') {
				continue;
			}
			result.append(c);
		}
		return result.toString();
	}

	/** Whether the shipped registry knows the name; used to validate the configuration at startup. */
	public static boolean isShippedName(String name) {
		return STANDARD.isKnown(name);
	}

	public boolean isKnown(String name) {
		return DECIMAL_COMMA.equals(name) || textRules.containsKey(name);
	}

	/** The rules for the given names, in registry order, each once. */
	List<NormalisationRule> ordered(Set<String> names) {
		List<NormalisationRule> result = new ArrayList<>();
		for (Map.Entry<String, NormalisationRule> entry : textRules.entrySet()) {
			if (names.contains(entry.getKey())) {
				result.add(entry.getValue());
			}
		}
		return result;
	}
}
