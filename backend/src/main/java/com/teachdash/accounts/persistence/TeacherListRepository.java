package com.teachdash.accounts.persistence;

import java.util.List;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.teachdash.accounts.domain.User;

/** The admin's paged and searchable teacher list (list-paging R1, accounts R12). */
@Repository
public class TeacherListRepository {

	private final JdbcClient jdbc;

	TeacherListRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public List<User> findTeachersPage(String pattern, int size, long offset) {
		return jdbc.sql("""
				select id, email, name, role, password_hash, time_zone, native_language,
					active, session_version, created_at
				from users
				where role = 'TEACHER'
					and (:pattern::text is null
						or translate(lower(name), 'ё', 'е') like translate(lower(:pattern), 'ё', 'е') escape '\\'
						or translate(lower(email), 'ё', 'е') like translate(lower(:pattern), 'ё', 'е') escape '\\')
				order by name collate "und-x-icu", id
				limit :size offset :offset
				""")
				.param("pattern", pattern)
				.param("size", size)
				.param("offset", offset)
				.query(User.class)
				.list();
	}

	public long countTeachers(String pattern) {
		return jdbc.sql("""
				select count(*)
				from users
				where role = 'TEACHER'
					and (:pattern::text is null
						or translate(lower(name), 'ё', 'е') like translate(lower(:pattern), 'ё', 'е') escape '\\'
						or translate(lower(email), 'ё', 'е') like translate(lower(:pattern), 'ё', 'е') escape '\\')
				""")
				.param("pattern", pattern)
				.query(Long.class)
				.single();
	}
}
