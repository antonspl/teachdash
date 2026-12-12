package com.teachdash.support;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

/** Image headers built byte by byte: a JPEG from its segments, a PNG with IHDR and CRC bytes, a WebP of each chunk kind, a GIF. */
public final class ImageFixtures {

	public static final int SOF0 = 0xC0;

	public static final int SOF2 = 0xC2;

	public static final int DHT = 0xC4;

	public static final int SOF9 = 0xC9;

	public static final int DAC = 0xCC;

	public static final int APP0 = 0xE0;

	public static final int APP1 = 0xE1;

	private ImageFixtures() {
	}

	/** The two bytes FF and the marker. */
	public static byte[] marker(int marker) {
		return new byte[] { (byte) 0xFF, (byte) marker };
	}

	public static byte[] soi() {
		return marker(0xD8);
	}

	public static byte[] eoi() {
		return marker(0xD9);
	}

	public static byte[] sos() {
		return marker(0xDA);
	}

	/** A segment of the marker with zero payload bytes; its length field is the payload length plus 2. */
	public static byte[] segment(int marker, int payloadLength) {
		return segment(marker, new byte[payloadLength]);
	}

	public static byte[] segment(int marker, byte[] payload) {
		return segmentWithLength(marker, payload.length + 2, payload);
	}

	/** A segment whose length field says something else than the payload holds. */
	public static byte[] segmentWithLength(int marker, int lengthField, byte[] payload) {
		return concat(marker(marker), new byte[] { (byte) (lengthField >> 8), (byte) lengthField }, payload);
	}

	/** A frame header segment (SOF0, SOF2, SOF9 and the others) of one component with the given size. */
	public static byte[] sof(int marker, int width, int height) {
		byte[] payload = { 8, (byte) (height >> 8), (byte) height, (byte) (width >> 8), (byte) width, 1, 1, 0x11, 0 };
		return segment(marker, payload);
	}

	/** An SOI followed by the parts. */
	public static byte[] jpeg(byte[]... parts) {
		return concat(soi(), concat(parts));
	}

	/** A JPEG with a JFIF APP0 segment and a frame header of the marker. */
	public static byte[] jpegWithSof(int marker, int width, int height) {
		return jpeg(segment(APP0, ascii("JFIF\0")), sof(marker, width, height));
	}

	/** An EXIF APP1 segment whose thumbnail has its own SOF0 of width 0 and height 0. */
	public static byte[] exifWithThumbnail() {
		byte[] thumbnail = jpeg(sof(SOF0, 0, 0), eoi());
		return segment(APP1, concat(ascii("Exif\0\0"), thumbnail));
	}

	/** The signature and a complete IHDR chunk with the 4 CRC bytes (the CRC is not computed). */
	public static byte[] png(long width, long height) {
		return concat(
				new byte[] { (byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n' },
				new byte[] { 0, 0, 0, 13 }, ascii("IHDR"), be32(width), be32(height), new byte[] { 8, 2, 0, 0, 0 },
				new byte[] { 0x12, 0x34, 0x56, 0x78 });
	}

	/** RIFF, the size, WEBP and a VP8 chunk with its frame header; the 14-bit sizes are stored as they are. */
	public static byte[] webpVp8(int width, int height) {
		byte[] frame = { 0x10, 0, 0, (byte) 0x9D, 0x01, 0x2A, (byte) width, (byte) (width >> 8 & 0x3F),
				(byte) height, (byte) (height >> 8 & 0x3F) };
		return riff(22, concat(ascii("VP8 "), le32(frame.length), frame));
	}

	/** A VP8L chunk with the signature byte 2F and the packed sizes (stored as size minus 1). */
	public static byte[] webpVp8l(int width, int height) {
		return webpVp8l(width, height, 17);
	}

	public static byte[] webpVp8l(int width, int height, long riffSize) {
		long packed = (width - 1) | ((long) (height - 1) << 14);
		byte[] header = concat(new byte[] { 0x2F }, le32(packed));
		return riff(riffSize, concat(ascii("VP8L"), le32(header.length), header));
	}

	/** A VP8X chunk with flags and the canvas sizes (stored as size minus 1, 24 bits each). */
	public static byte[] webpVp8x(int width, int height) {
		byte[] header = new byte[10];
		for (int i = 0; i < 3; i++) {
			header[4 + i] = (byte) ((width - 1) >> (8 * i));
			header[7 + i] = (byte) ((height - 1) >> (8 * i));
		}
		return riff(22, concat(ascii("VP8X"), le32(header.length), header));
	}

	/** GIF89a and the logical screen descriptor. */
	public static byte[] gif(int width, int height) {
		return concat(ascii("GIF89a"),
				new byte[] { (byte) width, (byte) (width >> 8), (byte) height, (byte) (height >> 8), 0, 0, 0 });
	}

	public static byte[] concat(byte[]... parts) {
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		for (byte[] part : parts) {
			out.writeBytes(part);
		}
		return out.toByteArray();
	}

	private static byte[] riff(long riffSize, byte[] chunk) {
		return concat(ascii("RIFF"), le32(riffSize), ascii("WEBP"), chunk);
	}

	private static byte[] be32(long value) {
		return new byte[] { (byte) (value >> 24), (byte) (value >> 16), (byte) (value >> 8), (byte) value };
	}

	private static byte[] le32(long value) {
		return new byte[] { (byte) value, (byte) (value >> 8), (byte) (value >> 16), (byte) (value >> 24) };
	}

	private static byte[] ascii(String text) {
		return text.getBytes(StandardCharsets.ISO_8859_1);
	}
}
