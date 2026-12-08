package com.teachdash.items.domain.normalise;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(AnswerNormalisationProperties.class)
class AnswerNormalisationConfig {

	@Bean
	NormalisationRules normalisationRules() {
		return NormalisationRules.standard();
	}
}
