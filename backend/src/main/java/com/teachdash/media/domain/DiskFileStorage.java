package com.teachdash.media.domain;

import java.io.IOException;
import java.io.InputStream;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

// STUB: pass 1 only; replaced by the real implementation in task 3.1.
@Component
public class DiskFileStorage implements FileStorage {

	private final String root;

	public DiskFileStorage(@Value("${teachdash.media.dir}") String root) {
		this.root = root;
	}

	@Override
	public Stored put(String key, InputStream content) throws IOException {
		return new Stored(0, "");
	}

	@Override
	public InputStream open(String key, long offset, long length) throws IOException {
		return InputStream.nullInputStream();
	}

	@Override
	public void delete(String key) throws IOException {
	}

	@Override
	public boolean exists(String key) {
		return false;
	}
}
