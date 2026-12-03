'use strict';
// Generates icon.png (512x512), icon-256.png (256x256) and icon.ico (PNG entry)
// Drawn programmatically: dark rounded square + white router/Wi-Fi glyph.
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

const SS = 4; // supersampling factor for anti-aliasing

function render(size) {
  const S = size * SS;
  const buf = new Float32Array(S * S * 4); // RGBA float 0..1

  const bg = [0.055, 0.075, 0.14, 1]; // deep navy
  const bgEdge = [0.09, 0.22, 0.32, 1]; // teal-ish tint near edges (subtle)
  const fg = [1, 1, 1, 1];

  const radius = S * 0.22;
  const cx = S / 2;

  function setPx(x, y, color, alpha) {
    const i = (y * S + x) * 4;
    buf[i] = color[0] * alpha + buf[i] * (1 - alpha);
    buf[i + 1] = color[1] * alpha + buf[i + 1] * (1 - alpha);
    buf[i + 2] = color[2] * alpha + buf[i + 2] * (1 - alpha);
    buf[i + 3] = Math.max(buf[i + 3], alpha);
  }

  function insideRoundedRect(x, y) {
    const r = radius;
    const dx = Math.max(r - x, 0, x - (S - 1 - r));
    const dy = Math.max(r - y, 0, y - (S - 1 - r));
    return dx * dx + dy * dy <= r * r || (x >= r && x < S - r) || (y >= r && y < S - r)
      ? (dx === 0 || dy === 0) || dx * dx + dy * dy <= r * r
      : false;
  }

  // Background: rounded square with a gentle radial tint.
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      // rounded-rect test
      const qx = Math.abs(x - cx + 0.5) - (S / 2 - radius);
      const qy = Math.abs(y - cx + 0.5) - (S / 2 - radius);
      const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
      if (d > 0) continue;
      const distC = Math.hypot(x - cx, y - cx) / (S / 2);
      const t = Math.max(0, 1 - distC) * 0.55;
      const col = [
        bg[0] + (bgEdge[0] - bg[0]) * t,
        bg[1] + (bgEdge[1] - bg[1]) * t,
        bg[2] + (bgEdge[2] - bg[2]) * t,
        1,
      ];
      setPx(x, y, col, 1);
    }
  }

  // Wi-Fi glyph: three arcs + centre dot, origin above the router body.
  const ox = cx;
  const oy = S * 0.60; // arc origin (dot centre)
  const arcRadii = [S * 0.13, S * 0.235, S * 0.34];
  const arcThick = S * 0.052;
  const dotR = S * 0.052;

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = x - ox;
      const dy = y - oy;
      const dist = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx); // arcs span the upward fan: -160deg..-20deg
      const deg = (ang * 180) / Math.PI;
      let on = false;
      if (dist <= dotR) on = true;
      if (deg >= -158 && deg <= -22) {
        for (const r of arcRadii) {
          if (Math.abs(dist - r) <= arcThick / 2) on = true;
          // round caps
          for (const capDeg of [-158, -22]) {
            const capRad = (capDeg * Math.PI) / 180;
            const capX = ox + r * Math.cos(capRad);
            const capY = oy + r * Math.sin(capRad);
            if (Math.hypot(x - capX, y - capY) <= arcThick / 2) on = true;
          }
        }
      }
      if (on) setPx(x, y, fg, 1);
    }
  }

  // Router body: rounded bar under the dot with two small LED dots.
  const bodyW = S * 0.52;
  const bodyH = S * 0.115;
  const bodyX = cx - bodyW / 2;
  const bodyY = S * 0.70;
  const bodyR = S * 0.05;
  for (let y = Math.floor(bodyY); y < bodyY + bodyH; y++) {
    for (let x = Math.floor(bodyX); x < bodyX + bodyW; x++) {
      const qx = Math.abs(x - (bodyX + bodyW / 2) + 0.5) - (bodyW / 2 - bodyR);
      const qy = Math.abs(y - (bodyY + bodyH / 2) + 0.5) - (bodyH / 2 - bodyR);
      const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - bodyR;
      if (d <= 0) setPx(x, y, fg, 1);
    }
  }
  // LED cut-outs (draw background colour back) + one teal LED.
  const ledY = bodyY + bodyH / 2;
  const ledXs = [cx - bodyW * 0.32, cx - bodyW * 0.14, cx + bodyW * 0.22];
  ledXs.forEach((lx, idx) => {
    for (let y = Math.floor(ledY - S * 0.02); y < ledY + S * 0.02; y++) {
      for (let x = Math.floor(lx - S * 0.02); x < lx + S * 0.02; x++) {
        if (Math.hypot(x - lx, y - ledY) <= S * 0.016) {
          setPx(x, y, idx === 2 ? [0.15, 0.85, 0.65, 1] : bg, 1);
        }
      }
    }
  });

  // Downsample SS x SS -> size x size RGBA bytes.
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const i = ((y * SS + sy) * S + (x * SS + sx)) * 4;
          r += buf[i]; g += buf[i + 1]; b += buf[i + 2]; a += buf[i + 3];
        }
      }
      const n = SS * SS;
      const o = (y * size + x) * 4;
      out[o] = Math.round((r / n) * 255);
      out[o + 1] = Math.round((g / n) * 255);
      out[o + 2] = Math.round((b / n) * 255);
      out[o + 3] = Math.round((a / n) * 255);
    }
  }
  return out;
}

// --- minimal PNG encoder ---
function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(rgba, size) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// --- ICO writer (single 256x256 PNG entry; 0 means 256 in ICO headers) ---
function encodeICO(png256) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // count
  const entry = Buffer.alloc(16);
  entry[0] = 0; // width 256
  entry[1] = 0; // height 256
  entry[2] = 0; // palette
  entry[3] = 0; // reserved
  entry.writeUInt16LE(1, 4); // planes
  entry.writeUInt16LE(32, 6); // bpp
  entry.writeUInt32LE(png256.length, 8);
  entry.writeUInt32LE(6 + 16, 12); // offset
  return Buffer.concat([header, entry, png256]);
}

const dir = __dirname;
const png512 = encodePNG(render(512), 512);
const png256 = encodePNG(render(256), 256);
fs.writeFileSync(path.join(dir, 'icon.png'), png512);
fs.writeFileSync(path.join(dir, 'icon-256.png'), png256);
fs.writeFileSync(path.join(dir, 'icon.ico'), encodeICO(png256));
console.log('icon.png', png512.length, 'bytes; icon.ico', png256.length + 22, 'bytes');
