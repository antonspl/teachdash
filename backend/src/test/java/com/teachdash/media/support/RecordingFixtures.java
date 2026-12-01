package com.teachdash.media.support;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import com.teachdash.support.MediaFixtures;

/** WebM and MP4 recordings as browsers write them: an EBML header with a DocType, or an ftyp box with a brand. */
public final class RecordingFixtures {

	private static final byte[] EBML_MAGIC = { 0x1A, 0x45, (byte) 0xDF, (byte) 0xA3 };

	private static final byte[] EBML_VERSION = { 0x42, (byte) 0x86 };

	private static final byte[] EBML_READ_VERSION = { 0x42, (byte) 0xF7 };

	private static final byte[] EBML_MAX_ID_LENGTH = { 0x42, (byte) 0xF2 };

	private static final byte[] EBML_MAX_SIZE_LENGTH = { 0x42, (byte) 0xF3 };

	private static final byte[] DOC_TYPE = { 0x42, (byte) 0x82 };

	private static final byte[] DOC_TYPE_VERSION = { 0x42, (byte) 0x87 };

	private static final byte[] DOC_TYPE_READ_VERSION = { 0x42, (byte) 0x85 };

	private static final byte[] VOID = { (byte) 0xEC };

	private RecordingFixtures() {
	}

	/** The header Chrome writes for Opus: DocType "webm" starts at byte 24; zero padded to the size. */
	public static byte[] webm(int size) {
		return MediaFixtures.padded(header(null, standardElements("webm", 1)), size);
	}

	/** The four numeric elements before the DocType each hold a five-byte value, so "webm" starts at byte 40. */
	public static byte[] webmWithLongElementsBeforeDocType() {
		return MediaFixtures.padded(header(null, List.of(
				element(EBML_VERSION, number(5, 1)),
				element(EBML_READ_VERSION, number(5, 1)),
				element(EBML_MAX_ID_LENGTH, number(5, 4)),
				element(EBML_MAX_SIZE_LENGTH, number(5, 8)),
				element(DOC_TYPE, ascii("webm")),
				element(DOC_TYPE_VERSION, number(1, 4)),
				element(DOC_TYPE_READ_VERSION, number(1, 2)))), 200);
	}

	/** The DocType sits between the version elements instead of after them. */
	public static byte[] webmWithReorderedElements() {
		return MediaFixtures.padded(header(null, List.of(
				element(DOC_TYPE_VERSION, number(1, 4)),
				element(DOC_TYPE_READ_VERSION, number(1, 2)),
				element(DOC_TYPE, ascii("webm")),
				element(EBML_VERSION, number(1, 1)),
				element(EBML_READ_VERSION, number(1, 1)),
				element(EBML_MAX_ID_LENGTH, number(1, 4)),
				element(EBML_MAX_SIZE_LENGTH, number(1, 8)))), 200);
	}

	/** A Void element of 60 bytes comes first, so "webm" starts at byte 70, after the first 64 bytes. */
	public static byte[] webmWithDocTypeAfter64Bytes() {
		return MediaFixtures.padded(header(null, List.of(
				element(VOID, new byte[60]),
				element(DOC_TYPE, ascii("webm")))), 200);
	}

	/** The header says it holds 120 bytes, the file ends after 36. */
	public static byte[] webmWhoseHeaderClaimsMoreThanTheFile() {
		return header(120, standardElements("webm", 1));
	}

	/** A Matroska file: a valid EBML header with the DocType "matroska". */
	public static byte[] matroska(int size) {
		return MediaFixtures.padded(header(null, standardElements("matroska", 1)), size);
	}

	/** A WebM cut after 12 bytes, inside the EBML header. */
	public static byte[] webmCutInsideTheHeader() {
		return java.util.Arrays.copyOf(webm(64), 12);
	}

	/** An MP4 whose ftyp box has the given major brand, zero padded to the size. */
	public static byte[] mp4(String brand, int size) {
		return MediaFixtures.padded(MediaFixtures.ftyp(brand), size);
	}

	public static byte[] ogg() {
		return MediaFixtures.padded(ascii("OggS"), 64);
	}

	public static byte[] text() {
		return "just some text, not a recording".getBytes(StandardCharsets.UTF_8);
	}

	private static List<byte[]> standardElements(String docType, int version) {
		return List.of(
				element(EBML_VERSION, number(1, version)),
				element(EBML_READ_VERSION, number(1, 1)),
				element(EBML_MAX_ID_LENGTH, number(1, 4)),
				element(EBML_MAX_SIZE_LENGTH, number(1, 8)),
				element(DOC_TYPE, ascii(docType)),
				element(DOC_TYPE_VERSION, number(1, 4)),
				element(DOC_TYPE_READ_VERSION, number(1, 2)));
	}

	/** The EBML magic, a one-byte size (the content length, or the claimed one) and the elements. */
	private static byte[] header(Integer claimedSize, List<byte[]> elements) {
		ByteArrayOutputStream content = new ByteArrayOutputStream();
		elements.forEach(content::writeBytes);
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		out.writeBytes(EBML_MAGIC);
		out.write(0x80 | (claimedSize != null ? claimedSize : content.size()));
		out.writeBytes(content.toByteArray());
		return out.toByteArray();
	}

	private static byte[] element(byte[] id, byte[] data) {
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		out.writeBytes(id);
		out.write(0x80 | data.length);
		out.writeBytes(data);
		return out.toByteArray();
	}

	/** A big-endian unsigned number of the given width. */
	private static byte[] number(int width, int value) {
		byte[] bytes = new byte[width];
		bytes[width - 1] = (byte) value;
		return bytes;
	}

	private static byte[] ascii(String text) {
		return text.getBytes(StandardCharsets.ISO_8859_1);
	}
}
