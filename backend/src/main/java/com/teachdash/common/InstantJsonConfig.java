package com.teachdash.common;

import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;

import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import tools.jackson.core.JsonGenerator;
import tools.jackson.databind.SerializationContext;
import tools.jackson.databind.ValueSerializer;
import tools.jackson.databind.module.SimpleModule;

/** An API instant is ISO-8601 UTC with exactly three fraction digits, cut and not rounded: ".000" is kept. */
@Configuration(proxyBeanMethods = false)
class InstantJsonConfig {

	private static final DateTimeFormatter MILLIS = DateTimeFormatter.ofPattern("uuuu-MM-dd'T'HH:mm:ss.SSS'Z'")
			.withZone(ZoneOffset.UTC);

	@Bean
	JsonMapperBuilderCustomizer instantMillisCustomizer() {
		SimpleModule module = new SimpleModule("instant-millis");
		module.addSerializer(Instant.class, new ValueSerializer<Instant>() {
			@Override
			public void serialize(Instant value, JsonGenerator generator, SerializationContext context) {
				generator.writeString(MILLIS.format(value));
			}
		});
		return builder -> builder.addModule(module);
	}
}
