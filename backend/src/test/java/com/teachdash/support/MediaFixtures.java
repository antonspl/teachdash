package com.teachdash.media.support;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import javax.imageio.ImageIO;

/** Small file contents with the signatures the sniffer looks at; the rest of a file is zero padding. */
public final class MediaFixtures {

	private MediaFixtures() {
	}

	/** The head followed by zero bytes up to the given size; a head longer than the size is kept whole. */
	public static byte[] padded(byte[] head, int size) {
		return Arrays.copyOf(head, Math.max(size, head.length));
	}

	public static byte[] jpeg() {
		return image("jpg");
	}

	public static byte[] png() {
		return image("png");
	}

	public static byte[] gif() {
		return image("gif");
	}

	/** A RIFF container with a WEBP form type and a VP8L chunk header, zero padded; enough for the signature. */
	public static byte[] webp() {
		return padded(concat(ascii("RIFF"), new byte[] { 0x1A, 0, 0, 0 }, ascii("WEBP"), ascii("VP8L")), 32);
	}

	public static byte[] gif88a() {
		return padded(ascii("GIF88a"), 32);
	}

	public static byte[] mp3WithId3() {
		return padded(concat(ascii("ID3"), new byte[] { 3, 0, 0, 0, 0, 0, 0 }), 64);
	}

	/** An MPEG-1 Layer III frame header (FF FB 90 00): sync, valid version, layer, bitrate and sample rate. */
	public static byte[] mp3FrameSyncOnly() {
		return padded(new byte[] { (byte) 0xFF, (byte) 0xFB, (byte) 0x90, 0x00 }, 64);
	}

	/** An ISO base media file whose ftyp box has the given four-character brand, such as M4A, M4B, mp42, isom. */
	public static byte[] ftyp(String brand) {
		return padded(concat(new byte[] { 0, 0, 0, 0x18 }, ascii("ftyp"), ascii(brand),
				new byte[] { 0, 0, 0, 0 }, ascii(brand), ascii("isom")), 64);
	}

	public static byte[] m4a() {
		return ftyp("M4A ");
	}

	public static byte[] m4b() {
		return ftyp("M4B ");
	}

	/** A phone video: the major brand mp42 with M4A among the compatible brands, which does not make it audio. */
	public static byte[] mp42WithM4aCompatible() {
		return ftypWithCompatible("mp42", "M4A ");
	}

	/** The major brand isom with M4A among the compatible brands. */
	public static byte[] isomWithM4aCompatible() {
		return ftypWithCompatible("isom", "M4A ");
	}

	/** An ftyp box cut after the major brand's first bytes: 10 bytes, fewer than the 12 a brand check needs. */
	public static byte[] truncatedFtyp() {
		return concat(new byte[] { 0, 0, 0, 0x18 }, ascii("ftyp"), ascii("M4"));
	}

	private static byte[] ftypWithCompatible(String major, String compatible) {
		return padded(concat(new byte[] { 0, 0, 0, 0x1C }, ascii("ftyp"), ascii(major),
				new byte[] { 0, 0, 0, 0 }, ascii("isom"), ascii(compatible), ascii("mp42")), 64);
	}

	/** A QuickTime video: an ftyp box with the brand "qt  ", which is not accepted. */
	public static byte[] qtVideo() {
		return ftyp("qt  ");
	}

	/** An AAC stream with an ADTS header (FF F1): the sync is there but the layer bits are 00, not Layer III. */
	public static byte[] aacAdts() {
		return padded(new byte[] { (byte) 0xFF, (byte) 0xF1, 0x50, (byte) 0x80, 0x02, 0x1F, (byte) 0xFC }, 64);
	}

	/** All bits set: a frame sync whose version, layer, bitrate and sample rate fields are invalid. */
	public static byte[] ffff() {
		byte[] bytes = new byte[64];
		Arrays.fill(bytes, (byte) 0xFF);
		return bytes;
	}

	/** A RIFF container with a WAVE form type: not WebP and not accepted. */
	public static byte[] wave() {
		return padded(concat(ascii("RIFF"), new byte[] { 0x24, 0, 0, 0 }, ascii("WAVE"), ascii("fmt ")), 64);
	}

	public static byte[] svg() {
		return utf8("<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"1\" height=\"1\"><rect width=\"1\" height=\"1\"/></svg>");
	}

	public static byte[] html() {
		return utf8("<!DOCTYPE html><html><body><script>alert(1)</script></body></html>");
	}

	public static byte[] pdf() {
		return padded(utf8("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n"), 64);
	}

	private static byte[] image(String format) {
		BufferedImage image = new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB);
		image.setRGB(0, 0, 0xFF0000);
		image.setRGB(1, 1, 0x0000FF);
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		try {
			if (!ImageIO.write(image, format, out)) {
				throw new IllegalStateException("No image writer for " + format);
			}
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		return out.toByteArray();
	}

	private static byte[] ascii(String text) {
		return text.getBytes(StandardCharsets.ISO_8859_1);
	}

	private static byte[] utf8(String text) {
		return text.getBytes(StandardCharsets.UTF_8);
	}

	private static byte[] concat(byte[]... parts) {
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		for (byte[] part : parts) {
			out.writeBytes(part);
		}
		return out.toByteArray();
	}
}
