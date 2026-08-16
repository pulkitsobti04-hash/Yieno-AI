/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/mask.js — builds a grayscale PNG inpainting mask with zero
// dependencies (Node's built-in zlib only — no canvas/sharp, which are
// awkward to run as native binaries on Vercel's serverless Node runtime).
//
// Workers AI has no segmentation model, so there's no way to auto-detect
// where the actual subject is in an uploaded photo. This uses a heuristic
// instead: a soft-edged ellipse covering the frame's center — a reasonable
// approximation for the single-centered-subject photos (portraits, product
// shots, movie posters) the Change Background tool is built for. It will
// mis-mask off-center or multi-subject photos; that's a known limitation of
// not having real segmentation available, not something to paper over.
//
// Mask convention (runwayml/stable-diffusion-inpainting, which Workers AI's
// @cf/runwayml/stable-diffusion-v1-5-inpainting wraps): 255 (white) = area
// the model is free to repaint, 0 (black) = area to leave untouched.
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
 * Builds a base64 grayscale PNG mask: black center ellipse (keep/subject),
 * white everywhere else (repaint/background). `feather` softens the edge
 * over N pixels so the seam blends instead of leaving a hard ring.
 */
export function buildCenterSubjectMaskBase64(size = 512, { feather = 24 } = {}) {
  const width = size, height = size;
  const pixels = Buffer.alloc(width * height, 255); // default: repaint everywhere

  // Ellipse sized to cover a typical centered subject: fairly wide, tall
  // enough to include head-to-waist framing, sitting slightly above center
  // (most portrait/product photos have more headroom below than above).
  const cx = width / 2;
  const cy = height * 0.52;
  const rx = width * 0.34;
  const ry = height * 0.46;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Normalized elliptical distance: 0 at center, 1 at the ellipse edge.
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const dist = Math.sqrt(dx * dx + dy * dy);
      let value;
      if (dist <= 1) {
        // Inside the ellipse: black (keep), feathering to white near the edge.
        const edgeDist = (1 - dist) * Math.min(rx, ry);
        value = edgeDist >= feather ? 0 : Math.round(255 * (1 - edgeDist / feather));
      } else {
        value = 255;
      }
      pixels[y * width + x] = value;
    }
  }

  return encodeGrayscalePng(width, height, pixels).toString('base64');
}
