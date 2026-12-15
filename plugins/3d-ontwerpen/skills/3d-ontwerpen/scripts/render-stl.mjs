// render-stl.mjs: software-renderer voor STL naar PNG, zonder GPU en zonder dependencies.
// Bedoeld als terugval als OpenSCAD geen OpenGL heeft (cloud-pc's, RDP, servers).
// Orthografische projectie, z-buffer, belichting per driehoek, randen licht aangezet.

import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

export function parseStl(buf) {
  const tris = [];
  const isAscii = buf.slice(0, 5).toString("ascii") === "solid" &&
    buf.toString("ascii", 0, Math.min(buf.length, 1024)).includes("facet");
  if (isAscii) {
    const v = [...buf.toString("ascii").matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].map((m) => [+m[1], +m[2], +m[3]]);
    for (let i = 0; i + 2 < v.length; i += 3) tris.push([v[i], v[i + 1], v[i + 2]]);
    return tris;
  }
  const n = buf.readUInt32LE(80);
  for (let i = 0; i < n; i++) {
    const o = 84 + i * 50 + 12;
    const p = (k) => [buf.readFloatLE(o + k * 12), buf.readFloatLE(o + k * 12 + 4), buf.readFloatLE(o + k * 12 + 8)];
    tris.push([p(0), p(1), p(2)]);
  }
  return tris;
}

const rad = (d) => (d * Math.PI) / 180;
const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; };
const ry = (a) => { const c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; };
const rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const apply = (M, p) => [0, 1, 2].map((i) => M[i][0] * p[0] + M[i][1] * p[1] + M[i][2] * p[2]);

// Zelfde aanzichtconventie als OpenSCAD --camera=...,rx,ry,rz: [90,0,0] kijkt vanaf -Y (voorkant).
export function viewMatrix([ax, ay, az]) {
  return mul(rx(-rad(ax)), mul(ry(-rad(ay)), rz(-rad(az))));
}

function png(width, height, rgb) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
    rgb.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
  ]);
}

export function renderStlToPng(stlPath, outPath, view, { width = 1000, height = 800 } = {}) {
  const tris = parseStl(readFileSync(stlPath));
  if (!tris.length) throw new Error(`Geen driehoeken in ${stlPath}`);
  const M = viewMatrix(view);
  const vt = tris.map((t) => t.map((p) => apply(M, p)));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const t of vt) for (const [x, y] of t) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const margin = 0.08;
  const scale = Math.min((width * (1 - 2 * margin)) / (maxX - minX || 1), (height * (1 - 2 * margin)) / (maxY - minY || 1));
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const sx = (x) => width / 2 + (x - cx) * scale;
  const sy = (y) => height / 2 - (y - cy) * scale;

  const zbuf = new Float64Array(width * height).fill(-Infinity);
  const rgb = Buffer.alloc(width * height * 3, 248);
  const light = (() => { const l = [0.35, 0.45, 0.82]; const n = Math.hypot(...l); return l.map((x) => x / n); })();
  const base = [61, 152, 160];

  for (const [a, b, c] of vt) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nrm = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const nl = Math.hypot(...nrm) || 1; nrm = nrm.map((x) => x / nl);
    if (nrm[2] < 0) nrm = nrm.map((x) => -x);
    const shade = 0.35 + 0.65 * Math.max(0, nrm[0] * light[0] + nrm[1] * light[1] + nrm[2] * light[2]);
    const col = base.map((x) => Math.min(255, Math.round(x * shade + 30 * shade)));
    const P = [a, b, c].map(([x, y, z]) => [sx(x), sy(y), z]);
    const x0 = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0])));
    const x1 = Math.min(width - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0])));
    const y0 = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1])));
    const y1 = Math.min(height - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])));
    const area = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w0 = ((P[1][0] - px) * (P[2][1] - py) - (P[2][0] - px) * (P[1][1] - py)) / area;
        const w1 = ((P[2][0] - px) * (P[0][1] - py) - (P[0][0] - px) * (P[2][1] - py)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
        const z = w0 * P[0][2] + w1 * P[1][2] + w2 * P[2][2];
        const i = y * width + x;
        if (z <= zbuf[i]) continue;
        zbuf[i] = z;
        rgb[i * 3] = col[0]; rgb[i * 3 + 1] = col[1]; rgb[i * 3 + 2] = col[2];
      }
    }
  }
  // Silhouet- en diepte-randen donker maken, zodat vormen leesbaar blijven.
  const out = Buffer.from(rgb);
  const depthRange = (() => { let lo = Infinity, hi = -Infinity; for (const z of zbuf) if (z > -Infinity) { lo = Math.min(lo, z); hi = Math.max(hi, z); } return hi - lo || 1; })();
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const z = zbuf[i];
      const nb = [zbuf[i - 1], zbuf[i + 1], zbuf[i - width], zbuf[i + width]];
      const edge = z > -Infinity
        ? nb.some((n) => n === -Infinity || Math.abs(n - z) > depthRange * 0.02)
        : nb.some((n) => n > -Infinity);
      if (edge) { out[i * 3] = 30; out[i * 3 + 1] = 45; out[i * 3 + 2] = 50; }
    }
  }
  writeFileSync(outPath, png(width, height, out));
  return outPath;
}
