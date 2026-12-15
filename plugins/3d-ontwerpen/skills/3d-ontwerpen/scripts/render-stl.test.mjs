import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseStl, renderStlToPng, viewMatrix } from "./render-stl.mjs";

const kubusStl = () => {
  const v = (x, y, z) => `vertex ${x} ${y} ${z}`;
  const f = (a, b, c) => `facet normal 0 0 0\nouter loop\n${v(...a)}\n${v(...b)}\n${v(...c)}\nendloop\nendfacet`;
  const p = [[0,0,0],[10,0,0],[10,10,0],[0,10,0],[0,0,10],[10,0,10],[10,10,10],[0,10,10]];
  const q = [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
  return `solid kubus\n${q.map(([a,b,c]) => f(p[a],p[b],p[c])).join("\n")}\nendsolid kubus\n`;
};

test("parseStl leest ASCII-STL", () => {
  assert.equal(parseStl(Buffer.from(kubusStl())).length, 12);
});

test("vooraanzicht [90,0,0] kijkt vanaf -Y: punt aan de voorkant ligt dichter bij de camera", () => {
  const M = viewMatrix([90, 0, 0]);
  const z = (p) => M[2][0] * p[0] + M[2][1] * p[1] + M[2][2] * p[2];
  assert.ok(z([0, -10, 0]) > z([0, 10, 0]));
});

test("renderStlToPng schrijft een geldige PNG", () => {
  const dir = mkdtempSync(join(tmpdir(), "render-stl-"));
  try {
    writeFileSync(join(dir, "k.stl"), kubusStl());
    renderStlToPng(join(dir, "k.stl"), join(dir, "k.png"), [55, 0, 25], { width: 200, height: 160 });
    const png = readFileSync(join(dir, "k.png"));
    assert.equal(png.subarray(1, 4).toString("ascii"), "PNG");
    assert.equal(png.readUInt32BE(16), 200);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
