package com.teachdash.media.support;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import com.teachdash.support.MediaFixtures;

/** Small photos as the answer upload sees them: the first bytes decide the type, the rest is zero padding. */
public final class PhotoFixtures {

	/** The marker of the GPS block inside the EXIF data of {@link #jpegWithExif(int)}. */
	public static final String GPS_MARKER = "GPSLatitude=59.93;GPSLongitude=30.31";

	private PhotoFixtures() {
	}

	/** A JPEG with an APP1 EXIF block carrying a GPS tag in its first bytes, padded to the size. */
	public static byte[] jpegWithExif(int size) {
		byte[] exif = concat(ascii("Exif"), new byte[] { 0, 0 }, ascii("II*"), new byte[] { 0, 8, 0, 0, 0 }, ascii(GPS_MARKER));
		int length = exif.length + 2;
		byte[] head = concat(
				new byte[] { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE1, (byte) (length >> 8), (byte) length },
				exif);
		return MediaFixtures.padded(head, size);
	}

	/** A JPEG without EXIF: SOI, a JFIF APP0 block, padded to the size. */
	public static byte[] jpeg(int size) {
		byte[] head = concat(
				new byte[] { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 16 },
				ascii("JFIF"), new byte[] { 0, 1, 1, 0, 0, 1, 0, 1, 0, 0 });
		return MediaFixtures.padded(head, size);
	}

	/** The PNG signature and an IHDR chunk, padded to the size. */
	public static byte[] png(int size) {
		byte[] head = concat(
				new byte[] { (byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n' },
				new byte[] { 0, 0, 0, 13 }, ascii("IHDR"), new byte[] { 0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0 });
		return MediaFixtures.padded(head, size);
	}

	/** RIFF, a size, WEBP and a VP8L chunk header, padded to the size. */
	public static byte[] webp(int size) {
		return MediaFixtures.padded(MediaFixtures.webp(), size);
	}

	/** A JPEG cut after two bytes: not enough for the signature. */
	public static byte[] jpegCutAfterTwoBytes() {
		return new byte[] { (byte) 0xFF, (byte) 0xD8 };
	}

	private static byte[] ascii(String text) {
		return text.getBytes(StandardCharsets.ISO_8859_1);
	}

	private static byte[] concat(byte[]... parts) {
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		for (byte[] part : parts) {
			out.writeBytes(part);
		}
		return out.toByteArray();
	}
}
