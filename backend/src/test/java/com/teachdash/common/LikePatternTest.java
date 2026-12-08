package com.teachdash.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import com.teachdash.common.search.LikePattern;

class LikePatternTest {

	@Test
	void termWithoutSpecialCharactersIsOnlyWrapped() {
		assertThat(LikePattern.contains("anna")).isEqualTo("%anna%");
	}

	@Test
	void percentIsEscaped() {
		assertThat(LikePattern.contains("50%")).isEqualTo("%50\\%%");
	}

	@Test
	void underscoreIsEscaped() {
		assertThat(LikePattern.contains("a_b")).isEqualTo("%a\\_b%");
	}

	@Test
	void backslashIsEscaped() {
		assertThat(LikePattern.contains("a\\b")).isEqualTo("%a\\\\b%");
	}

	@Test
	void backslashIsEscapedBeforeTheOthersSoTheirEscapesSurvive() {
		assertThat(LikePattern.contains("\\%_")).isEqualTo("%\\\\\\%\\_%");
	}

	@Test
	void searchTextIsTrimmedLoweredAndFoldsYo() {
		assertThat(LikePattern.forSearch("  ЁЛКА ")).isEqualTo("%елка%");
	}

	@Test
	void blankSearchTextGivesNoPattern() {
		assertThat(LikePattern.forSearch("   ")).isNull();
		assertThat(LikePattern.forSearch(null)).isNull();
	}
}
