package com.teachdash.common.search;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

import com.teachdash.common.ApiException;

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
	void searchTextIsTrimmedAndFoldingIsLeftToSql() {
		assertThat(LikePattern.forSearch("  ЁЛКА ")).isEqualTo("%ЁЛКА%");
	}

	@Test
	void blankSearchTextGivesNoPattern() {
		assertThat(LikePattern.forSearch("   ")).isNull();
		assertThat(LikePattern.forSearch(null)).isNull();
	}

	@Test
	void nulAndLoneSurrogateAreRejectedButAPairIsKept() {
		assertThatThrownBy(() -> LikePattern.forSearch("a\u0000b")).isInstanceOf(ApiException.class);
		assertThatThrownBy(() -> LikePattern.forSearch("a\ud800")).isInstanceOf(ApiException.class);
		assertThat(LikePattern.forSearch("\ud83d\ude00")).isEqualTo("%\ud83d\ude00%");
	}
}
