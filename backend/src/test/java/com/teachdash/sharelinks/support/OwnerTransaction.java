package com.teachdash.sharelinks.support;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.UUID;

import javax.sql.DataSource;

/**
 * A separate database transaction of the source owner. Opening it locks the course row, as the owner's own edits do;
 * its statements run on that connection and commit together with the release of the lock.
 */
public class OwnerTransaction implements AutoCloseable {

	private final Connection connection;

	private final int pid;

	public OwnerTransaction(DataSource dataSource, UUID courseId) throws SQLException {
		connection = dataSource.getConnection();
		connection.setAutoCommit(false);
		try (PreparedStatement lock = connection.prepareStatement("select id from courses where id = ? for update")) {
			lock.setObject(1, courseId);
			lock.executeQuery().close();
		}
		try (Statement statement = connection.createStatement();
				ResultSet row = statement.executeQuery("select pg_backend_pid()")) {
			row.next();
			pid = row.getInt(1);
		}
	}

	/** The database backend of this transaction, to find the requests that wait for its locks. */
	public int pid() {
		return pid;
	}

	/** A transaction with a lock timeout that edits the course and the lesson and locks the copier user row, failing instead of waiting for a lock. */
	public static void editWithoutWaiting(DataSource dataSource, UUID courseId, UUID lessonId, UUID copierId)
			throws SQLException {
		try (Connection edit = dataSource.getConnection()) {
			edit.setAutoCommit(false);
			try (Statement timeout = edit.createStatement()) {
				timeout.execute("set local lock_timeout = '2s'");
			}
			updateById(edit, "update courses set title = 'Renamed by the owner' where id = ?", courseId);
			updateById(edit, "update lessons set title = 'Renamed lesson' where id = ?", lessonId);
			updateById(edit, "update users set name = name where id = ?", copierId);
			edit.commit();
		}
	}

	/** Statements with the given ids as parameters, run inside this transaction. */
	public void update(String sql, Object... params) throws SQLException {
		try (PreparedStatement statement = connection.prepareStatement(sql)) {
			for (int i = 0; i < params.length; i++) {
				statement.setObject(i + 1, params[i]);
			}
			statement.executeUpdate();
		}
	}

	public void commit() throws SQLException {
		connection.commit();
	}

	private static void updateById(Connection connection, String sql, UUID id) throws SQLException {
		try (PreparedStatement statement = connection.prepareStatement(sql)) {
			statement.setObject(1, id);
			statement.executeUpdate();
		}
	}

	@Override
	public void close() throws SQLException {
		try {
			connection.rollback();
		}
		finally {
			connection.close();
		}
	}
}
