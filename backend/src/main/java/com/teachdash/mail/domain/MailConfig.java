package com.teachdash.mail.domain;

import java.util.Properties;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.mail.javamail.JavaMailSenderImpl;

import jakarta.annotation.PostConstruct;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(MailProperties.class)
public class MailConfig {

	private static final Logger log = LoggerFactory.getLogger(MailConfig.class);

	private final MailProperties properties;

	public MailConfig(MailProperties properties) {
		this.properties = properties;
	}

	@PostConstruct
	public void checkConfigured() {
		if (!properties.configured()) {
			log.warn("Mail is not configured (MAIL_HOST or MAIL_FROM is blank); mail jobs will fail at once");
		}
	}

	public void applyAuth(JavaMailSenderImpl sender) {
		String username = sender.getUsername();
		if (username != null && !username.isBlank()) {
			Properties mailProperties = sender.getJavaMailProperties();
			mailProperties.setProperty("mail.smtp.auth", "true");
		}
	}

	@Bean
	static BeanPostProcessor smtpAuthSwitch() {
		return new BeanPostProcessor() {

			@Override
			public Object postProcessAfterInitialization(Object bean, String beanName) {
				if (bean instanceof JavaMailSenderImpl sender) {
					new MailConfig(new MailProperties("", "", null)).applyAuth(sender);
				}
				return bean;
			}
		};
	}
}
