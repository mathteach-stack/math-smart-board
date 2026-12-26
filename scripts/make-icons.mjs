// Generates public/icon-512.png and public/icon-192.png from the same shapes as public/icon.svg.
// Uses only Node built-ins (zlib) so it works without ImageMagick, sharp, or a browser.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

function gradientAt(t) {
  const stops = [
    [0, [79, 70, 229]],
    [0.55, [124, 58, 237]],
    [1, [13, 148, 136]]
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (t <= t1) {
      const k = clamp((t - t0) / (t1 - t0));
      return c0.map((c, j) => c + (c1[j] - c) * k);
    }
  }
  return stops[stops.length - 1][1];
}

// Returns [r, g, b, a] (0..255) for a point in the 512x512 design space.
function sample(x, y) {
  const insideRect = (rx, ry, rw, rh, r) => {
    const cx = clamp(x, rx + r, rx + rw - r);
    const cy = clamp(y, ry + r, ry + rh - r);
    return Math.hypot(x - cx, y - cy) <= r || (x >= rx && x <= rx + rw && y >= ry && y <= ry + rh && Math.hypot(x - cx, y - cy) <= r);
  };
  const coverage = (x, y) => (insideRect(0, 0, 512, 512, 112) ? 1 : 0);

  let r = 0, g = 0, b = 0, a = 0;
  const over = (cr, cg, cb, ca) => {
    const na = ca + a * (1 - ca);
    if (na <= 0) return;
    r = (cr * ca + r * a * (1 - ca)) / na;
    g = (cg * ca + g * a * (1 - ca)) / na;
    b = (cb * ca + b * a * (1 - ca)) / na;
    a = na;
  };

  if (coverage(x, y)) {
    const [gr, gg, gb] = gradientAt((x + y) / 1024);
    over(gr, gg, gb, 1);
  }
  const dCircle = Math.hypot(x - 256, y - 256);
  if (dCircle <= 166) over(255, 255, 255, 0.1);
  if (dCircle >= 162 && dCircle <= 170) over(255, 255, 255, 0.35);

  const stroke = 15;
  const dA = Math.min(
    distToSegment(x, y, 150, 362, 242, 98),
    distToSegment(x, y, 242, 98, 334, 362),
    distToSegment(x, y, 188, 270, 300, 270)
  );
  if (dA <= stroke) over(255, 255, 255, 1);

  if (Math.hypot(x - 372, y - 132) <= 30) over(251, 191, 36, 1);
  if (Math.hypot(x - 142, y - 392) <= 20) over(94, 234, 212, 1);
  return [r, g, b, a * 255];
}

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
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function renderPng(size) {
  const SS = 3; // supersampling per axis for smooth edges
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let py = 0; py < size; py++) {
    const rowStart = py * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = ((px + (sx + 0.5) / SS) / size) * 512;
          const y = ((py + (sy + 0.5) / SS) / size) * 512;
          const [cr, cg, cb, ca] = sample(x, y);
          r += cr * ca; g += cg * ca; b += cb * ca; a += ca;
        }
      }
      const n = SS * SS;
      const off = rowStart + 1 + px * 4;
      if (a > 0) {
        raw[off] = Math.round(r / a);
        raw[off + 1] = Math.round(g / a);
        raw[off + 2] = Math.round(b / a);
        raw[off + 3] = Math.round(a / n);
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

mkdirSync('public', { recursive: true });
for (const size of [192, 512]) {
  const png = renderPng(size);
  writeFileSync(`public/icon-${size}.png`, png);
  console.log(`public/icon-${size}.png (${png.length} bytes)`);
}
