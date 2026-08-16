/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/mask.js — heuristic "where's the subject" mask for Change
// Background. Workers AI has no segmentation model, so there's no way to
// auto-detect where the real subject is in an uploaded photo. This uses a
// soft-edged ellipse covering the frame's center instead — a reasonable
// approximation for the single-centered-subject photos (portraits, product
// shots, movie posters) the tool targets. It will mis-mask off-center or
// multi-subject photos; that's a known limitation of not having real
// segmentation available, not something to paper over.
//
// Geometry was tuned empirically against Cloudflare's live inpainting
// endpoint: an earlier version covered ~90% of the frame height, which left
// almost no real background outside the "subject" region to ever change.
import zlib from 'zlib';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/** Encodes raw 8-bit grayscale pixel data as a minimal PNG (color type 0). */
function encodeGrayscalePng(width, height, pixels) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 0; // color type: grayscale
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  // Each scanline needs a leading filter-type byte (0 = none).
  const raw = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width + 1)] = 0;
    pixels.copy(raw, y * (width + 1) + 1, y * width, y * width + width);
  }
  const idat = zlib.deflateSync(raw);

  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Per-pixel "is this the subject" value at (x, y): 255 at the ellipse
 * center, feathering down to 0 at/beyond its edge. Shared by both the
 * grayscale-mask and alpha-buffer builders below so their geometry can
 * never drift apart.
 */
function subjectValue(x, y, width, height, feather) {
  const cx = width / 2;
  const cy = height * 0.52; // slightly below center: more headroom above than below
  const rx = width * 0.22;
  const ry = height * 0.3;
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist > 1) return 0;
  const edgeDist = (1 - dist) * Math.min(rx, ry);
  return edgeDist >= feather ? 255 : Math.round(255 * (edgeDist / feather));
}

/**
 * Builds a base64 grayscale PNG mask for SD-inpainting-style APIs: black
 * center ellipse (keep/subject), white everywhere else (repaint/background).
 */
export function buildCenterSubjectMaskBase64(size = 512, { feather = 24 } = {}) {
  const width = size, height = size;
  const pixels = Buffer.alloc(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      pixels[y * width + x] = 255 - subjectValue(x, y, width, height, feather);
    }
  }
  return encodeGrayscalePng(width, height, pixels).toString('base64');
}

/**
 * Builds a raw single-channel alpha buffer (length width*height, one byte
 * per pixel) at arbitrary — not necessarily square — dimensions: 255
 * (opaque) over the subject, 0 (transparent) over the background. Meant to
 * be fed to sharp as a raw alpha channel via `.joinChannel()` so the
 * original subject pixels show through a composite and the background
 * pixels are transparent, letting a separately generated background show
 * through instead.
 */
export function buildCenterSubjectAlphaRaw(width, height, { feather } = {}) {
  const f = feather ?? Math.round(Math.min(width, height) * 0.05);
  const pixels = Buffer.alloc(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      pixels[y * width + x] = subjectValue(x, y, width, height, f);
    }
  }
  return pixels;
}
