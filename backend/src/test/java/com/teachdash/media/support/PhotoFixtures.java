package com.teachdash.media.support;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import com.teachdash.support.ImageFixtures;
import com.teachdash.support.MediaFixtures;

/** Small photos as the answer upload sees them: the header after the first bytes decides the type, the rest is zero padding. */
public final class PhotoFixtures {

	/** The marker of the GPS block inside the EXIF data of {@link #jpegWithExif(int)}. */
	public static final String GPS_MARKER = "GPSLatitude=59.93;GPSLongitude=30.31";

	private PhotoFixtures() {
	}

	/** A JPEG with an APP1 EXIF block carrying a GPS tag before its SOF0 segment, padded to the size after the header. */
	public static byte[] jpegWithExif(int size) {
		byte[] exif = concat(ascii("Exif"), new byte[] { 0, 0 }, ascii("II*"), new byte[] { 0, 8, 0, 0, 0 },
				ascii(GPS_MARKER));
		byte[] head = ImageFixtures.jpeg(ImageFixtures.segment(ImageFixtures.APP1, exif),
				ImageFixtures.sof(ImageFixtures.SOF0, 1, 1));
		return MediaFixtures.padded(head, size);
	}

	/** A JPEG without EXIF: SOI, a JFIF APP0 block and a SOF0 segment, padded to the size after the header. */
	public static byte[] jpeg(int size) {
		return MediaFixtures.padded(ImageFixtures.jpegWithSof(ImageFixtures.SOF0, 1, 1), size);
	}

	/** The PNG signature and a 1x1 IHDR chunk with its CRC bytes, padded to the size after the header. */
	public static byte[] png(int size) {
		return MediaFixtures.padded(ImageFixtures.png(1, 1), size);
	}

	/** RIFF, a size, WEBP and a VP8 chunk with its header, padded to the size after the header. */
	public static byte[] webp(int size) {
		return MediaFixtures.padded(ImageFixtures.webpVp8(16, 16), size);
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
