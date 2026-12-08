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

	// STUB: pass 2 implements the page query
	public List<User> findTeachersPage(String q, int size, long offset) {
		throw new UnsupportedOperationException("STUB");
	}

	// STUB: pass 2 implements the count query
	public long countTeachers(String q) {
		throw new UnsupportedOperationException("STUB");
	}
}
