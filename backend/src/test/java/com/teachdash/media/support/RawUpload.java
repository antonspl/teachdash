package com.teachdash.media.support;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Locale;

import com.teachdash.support.TestClient;

/**
 * Sends the headers of a multipart upload to the student endpoint over a raw socket, with a declared Content-Length
 * that the body does not fill (or a chunked body), and reads the response within a timeout. A response that does not
 * come in time has the status -1.
 */
public final class RawUpload {

	private static final String BOUNDARY = "teachdash-raw-boundary";

	private static final Duration TIMEOUT = Duration.ofSeconds(4);

	/** The status and the body of the response; status -1 when none arrived within the timeout. */
	public record Result(
			int status,
			String body) {

		public boolean received() {
			return status != -1;
		}
	}

	private RawUpload() {
	}

	/** A request with the declared Content-Length and the first bytes of the body only (possibly none). */
	public static Result sendDeclared(int port, TestClient client, boolean csrfHeader, long contentLength,
			byte[] partialBody) {
		return send(port, client, csrfHeader, "Content-Length: " + contentLength, partialBody, false);
	}

	/** A request with the whole body as one chunk and the terminating chunk. */
	public static Result sendChunked(int port, TestClient client, byte[] fileBytes) {
		return send(port, client, true, "Transfer-Encoding: chunked", multipartBody(fileBytes), true);
	}

	/** The multipart body of one part named file. */
	public static byte[] multipartBody(byte[] fileBytes) {
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		write(out, "--" + BOUNDARY + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.webm\"\r\n"
				+ "Content-Type: audio/webm\r\n\r\n");
		out.writeBytes(fileBytes);
		write(out, "\r\n--" + BOUNDARY + "--\r\n");
		return out.toByteArray();
	}

	private static Result send(int port, TestClient client, boolean csrfHeader, String lengthHeader, byte[] body,
			boolean chunked) {
		StringBuilder head = new StringBuilder();
		head.append("POST /api/student/media HTTP/1.1\r\n");
		head.append("Host: localhost:").append(port).append("\r\n");
		head.append("Content-Type: multipart/form-data; boundary=").append(BOUNDARY).append("\r\n");
		head.append(lengthHeader).append("\r\n");
		StringBuilder cookies = new StringBuilder();
		for (String name : new String[] { "SESSION", "XSRF-TOKEN" }) {
			String value = client.cookie(name);
			if (value != null) {
				cookies.append(cookies.length() == 0 ? "" : "; ").append(name).append('=').append(value);
			}
		}
		if (cookies.length() > 0) {
			head.append("Cookie: ").append(cookies).append("\r\n");
		}
		String xsrf = client.cookie("XSRF-TOKEN");
		if (csrfHeader && xsrf != null) {
			head.append("X-XSRF-TOKEN: ").append(xsrf).append("\r\n");
		}
		head.append("\r\n");
		try (Socket socket = new Socket()) {
			socket.connect(new InetSocketAddress("localhost", port), (int) TIMEOUT.toMillis());
			socket.setSoTimeout((int) TIMEOUT.toMillis());
			OutputStream out = socket.getOutputStream();
			out.write(head.toString().getBytes(StandardCharsets.ISO_8859_1));
			if (chunked) {
				out.write((Integer.toHexString(body.length) + "\r\n").getBytes(StandardCharsets.ISO_8859_1));
				out.write(body);
				out.write("\r\n0\r\n\r\n".getBytes(StandardCharsets.ISO_8859_1));
			}
			else {
				out.write(body);
			}
			out.flush();
			return read(socket.getInputStream());
		}
		catch (SocketTimeoutException e) {
			return new Result(-1, "");
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private static Result read(InputStream in) throws IOException {
		ByteArrayOutputStream head = new ByteArrayOutputStream();
		int matched = 0;
		while (matched < 4) {
			int b = in.read();
			if (b == -1) {
				return new Result(-1, "");
			}
			head.write(b);
			matched = b == (matched % 2 == 0 ? '\r' : '\n') ? matched + 1 : (b == '\r' ? 1 : 0);
		}
		String headers = head.toString(StandardCharsets.ISO_8859_1);
		int status = Integer.parseInt(headers.substring(9, 12));
		String lower = headers.toLowerCase(Locale.ROOT);
		ByteArrayOutputStream body = new ByteArrayOutputStream();
		int lengthAt = lower.indexOf("content-length:");
		if (lengthAt >= 0) {
			int end = lower.indexOf("\r\n", lengthAt);
			int length = Integer.parseInt(lower.substring(lengthAt + 15, end).trim());
			for (int i = 0; i < length; i++) {
				int b = in.read();
				if (b == -1) {
					break;
				}
				body.write(b);
			}
		}
		else if (lower.contains("transfer-encoding: chunked")) {
			while (true) {
				int length = Integer.parseInt(readLine(in).trim(), 16);
				if (length == 0) {
					break;
				}
				body.writeBytes(in.readNBytes(length));
				readLine(in);
			}
		}
		return new Result(status, body.toString(StandardCharsets.UTF_8));
	}

	private static String readLine(InputStream in) throws IOException {
		StringBuilder line = new StringBuilder();
		int b;
		while ((b = in.read()) != -1 && b != '\n') {
			if (b != '\r') {
				line.append((char) b);
			}
		}
		return line.toString();
	}

	private static void write(ByteArrayOutputStream out, String text) {
		out.writeBytes(text.getBytes(StandardCharsets.UTF_8));
	}
}
