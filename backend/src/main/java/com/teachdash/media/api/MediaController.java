package com.teachdash.media.api;

import java.io.IOException;
import java.security.Principal;
import java.util.List;
import java.util.UUID;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpRange;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.MultipartHttpServletRequest;

import com.teachdash.common.ApiException;
import com.teachdash.media.api.dto.KindLimitResponse;
import com.teachdash.media.api.dto.LimitsResponse;
import com.teachdash.media.api.dto.UploadResponse;
import com.teachdash.media.domain.MediaFile;
import com.teachdash.media.domain.MediaService;
import com.teachdash.sharelinks.domain.ShareGrants;

@RestController
class MediaController {

	private final MediaService media;

	MediaController(MediaService media) {
		this.media = media;
	}

	@PostMapping("/api/teacher/media")
	@ResponseStatus(HttpStatus.CREATED)
	UploadResponse upload(@RequestParam(value = "file", required = false) MultipartFile file, Principal principal) {
		MediaFile saved = media.upload(UUID.fromString(principal.getName()), file);
		return new UploadResponse(saved.id(), saved.kind(), saved.contentType(), saved.sizeBytes());
	}

	@PostMapping("/api/student/media")
	@ResponseStatus(HttpStatus.CREATED)
	UploadResponse uploadAnswerFile(HttpServletRequest request, Principal principal) {
		UUID studentId = UUID.fromString(principal.getName());
		media.rejectOversizedAnswerUpload(studentId, request.getContentLengthLong());
		MultipartFile file = request instanceof MultipartHttpServletRequest multipart ? multipart.getFile("file")
				: null;
		MediaFile saved = media.uploadAnswerFile(studentId, file);
		return new UploadResponse(saved.id(), saved.kind(), saved.contentType(), saved.sizeBytes());
	}

	@GetMapping("/api/teacher/media/limits")
	LimitsResponse limits(Principal principal) {
		MediaService.Limits limits = media.limits(UUID.fromString(principal.getName()));
		return new LimitsResponse(
				kindLimit(limits.image()),
				kindLimit(limits.audio()),
				limits.usedBytes(),
				limits.quotaBytes());
	}

	private static KindLimitResponse kindLimit(MediaService.KindLimit limit) {
		return new KindLimitResponse(limit.maxBytes(), limit.types());
	}

	@GetMapping("/api/media/{id}")
	ResponseEntity<Resource> read(
			@PathVariable String id,
			@RequestHeader(value = HttpHeaders.RANGE, required = false) String rangeHeader,
			@RequestHeader(value = HttpHeaders.IF_RANGE, required = false) String ifRange,
			@RequestHeader(value = HttpHeaders.IF_NONE_MATCH, required = false) String ifNoneMatch,
			@RequestHeader(value = HttpHeaders.IF_MATCH, required = false) String ifMatch,
			Authentication authentication,
			HttpSession session) throws IOException {
		boolean teacher = authentication.getAuthorities().stream()
				.anyMatch(a -> a.getAuthority().equals("ROLE_TEACHER"));
		boolean admin = authentication.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
		MediaFile file = media.findReadable(
				UUID.fromString(authentication.getName()),
				parseId(id),
				teacher ? ShareGrants.read(session) : List.of(),
				admin);
		media.requireBytes(file);
		String etag = "\"" + file.sha256() + "\"";
		HttpHeaders headers = new HttpHeaders();
		headers.set(HttpHeaders.ACCEPT_RANGES, "bytes");
		headers.set("X-Content-Type-Options", "nosniff");
		headers.set("Content-Security-Policy", "sandbox; default-src 'none'");
		headers.set(HttpHeaders.CACHE_CONTROL, "private, no-cache");
		headers.set(HttpHeaders.CONTENT_DISPOSITION, "inline");
		headers.setETag(etag);

		// Answered here: Spring would otherwise evaluate If-Match after the stream is opened and
		// send a 412 with our Content-Length and no body. If-Match goes before If-None-Match (RFC 9110 13.2.2).
		if (ifMatch != null && !matchesStrong(ifMatch, etag)) {
			headers.setContentType(MediaType.parseMediaType(file.contentType()));
			return ResponseEntity.status(HttpStatus.PRECONDITION_FAILED).headers(headers).build();
		}
		if (matches(ifNoneMatch, etag)) {
			return ResponseEntity.status(HttpStatus.NOT_MODIFIED).headers(headers).build();
		}
		headers.setContentType(MediaType.parseMediaType(file.contentType()));

		long size = file.sizeBytes();
		HttpRange range = ifRange == null || ifRange.equals(etag) ? singleRange(rangeHeader) : null;
		if (range == null) {
			headers.setContentLength(size);
			return ResponseEntity.ok().headers(headers).body(new InputStreamResource(media.open(file, 0, size)));
		}
		long start = range.getRangeStart(size);
		if (start >= size) {
			headers.set(HttpHeaders.CONTENT_RANGE, "bytes */" + size);
			return ResponseEntity.status(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE).headers(headers).build();
		}
		long end = range.getRangeEnd(size);
		long length = end - start + 1;
		headers.set(HttpHeaders.CONTENT_RANGE, "bytes " + start + "-" + end + "/" + size);
		headers.setContentLength(length);
		return ResponseEntity.status(HttpStatus.PARTIAL_CONTENT)
				.headers(headers)
				.body(new InputStreamResource(media.open(file, start, length)));
	}

	/** An unknown, malformed, multi-range or unparsable Range is ignored. */
	private static HttpRange singleRange(String header) {
		if (header == null) {
			return null;
		}
		try {
			List<HttpRange> ranges = HttpRange.parseRanges(header);
			return ranges.size() == 1 ? ranges.get(0) : null;
		}
		catch (IllegalArgumentException e) {
			return null;
		}
	}

	private static boolean matches(String ifNoneMatch, String etag) {
		if (ifNoneMatch == null) {
			return false;
		}
		for (String candidate : ifNoneMatch.split(",")) {
			String value = candidate.strip();
			if (value.startsWith("W/")) {
				value = value.substring(2);
			}
			if (value.equals("*") || value.equals(etag)) {
				return true;
			}
		}
		return false;
	}

	private static boolean matchesStrong(String ifMatch, String etag) {
		for (String candidate : ifMatch.split(",")) {
			String value = candidate.strip();
			if (value.equals("*") || value.equals(etag)) {
				return true;
			}
		}
		return false;
	}

	private static UUID parseId(String id) {
		try {
			return UUID.fromString(id);
		}
		catch (IllegalArgumentException e) {
			throw ApiException.notFound();
		}
	}
}
