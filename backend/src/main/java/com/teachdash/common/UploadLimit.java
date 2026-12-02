package com.teachdash.common;

public interface UploadLimit {

	/** The limit reported when a request to the path exceeds the multipart limit. */
	long limitFor(String path);

	/** An error that is reported instead of the size error, such as a 404 for a student with no teacher; null for none. */
	default ApiException rejectionBeforeLimit(String path, String userName) {
		return null;
	}
}
