/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/imageInfo.js — reads the REAL type and pixel size of an image from its
// bytes (never from a filename or a client-sent Content-Type). Supports exactly
// the formats Image to Video accepts: JPEG, PNG, WebP. No dependencies.

/**
 * @param {Buffer|Uint8Array} buf
 * @returns {{ type: 'jpeg'|'png'|'webp', width: number, height: number } | null}
 *          null when the bytes are not one of the supported formats (or are truncated).
 */
export function inspectImage(buf) {
  if (!buf || buf.length < 24) return null;
  const b = buf;

  // PNG: 8-byte signature, then the IHDR chunk (width/height are big-endian at 16 and 20).
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) {
    if (b[12] !== 0x49 || b[13] !== 0x48 || b[14] !== 0x44 || b[15] !== 0x52) return null; // "IHDR"
    return { type: 'png', width: readU32BE(b, 16), height: readU32BE(b, 20) };
  }

  // JPEG: FFD8, then walk the marker segments until a Start-Of-Frame.
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      let marker = b[i + 1];
      while (marker === 0xff && i + 2 < b.length) { i++; marker = b[i + 1]; } // fill bytes
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; } // no length
      const len = (b[i + 2] << 8) | b[i + 3];
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) {
        return { type: 'jpeg', height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8] };
      }
      if (len < 2) return null;
      i += 2 + len;
    }
    return null;
  }

  // WebP: "RIFF" <size> "WEBP", then a VP8 / VP8L / VP8X chunk.
  if (str(b, 0, 4) === 'RIFF' && str(b, 8, 4) === 'WEBP') {
    const fourcc = str(b, 12, 4);
    if (fourcc === 'VP8 ' && b.length >= 30 && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a) {
      return { type: 'webp', width: (b[26] | (b[27] << 8)) & 0x3fff, height: (b[28] | (b[29] << 8)) & 0x3fff };
    }
    if (fourcc === 'VP8L' && b.length >= 25 && b[20] === 0x2f) {
      const bits = (b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24)) >>> 0;
      return { type: 'webp', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    if (fourcc === 'VP8X' && b.length >= 30) {
      return { type: 'webp', width: (b[24] | (b[25] << 8) | (b[26] << 16)) + 1, height: (b[27] | (b[28] << 8) | (b[29] << 16)) + 1 };
    }
    return null;
  }

  return null;
}

function readU32BE(b, o) {
  return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
}

function str(b, o, n) {
  let s = '';
  for (let i = 0; i < n; i++) s += String.fromCharCode(b[o + i]);
  return s;
}
