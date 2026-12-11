package com.teachdash.admincontent.api.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.teachdash.admincontent.domain.AdminContentService.PartWithItems;
import com.teachdash.items.api.dto.ItemResponse;

public record AdminPartResponse(
		UUID id,
		String title,
		int position,
		Instant createdAt,
		Instant updatedAt,
		List<ItemResponse> items) {

	public static AdminPartResponse from(PartWithItems source) {
		return new AdminPartResponse(
				source.part().id(),
				source.part().title(),
				source.part().position(),
				source.part().createdAt(),
				source.part().updatedAt(),
				source.items().stream().map(ItemResponse::from).toList());
	}
}
