import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluateSummary, extractParams, H2D, VIEWS } from "./scad.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const skillDir = resolve(here, "..");
const pluginDir = resolve(skillDir, "..", "..");
const repoRoot = resolve(pluginDir, "..", "..");

const summary = (size, min = [0, 0, 0], simple = true) => ({
  geometry: { bounding_box: { size, min, max: size.map((s, i) => s + min[i]) }, simple, facets: 10 },
});

test("evaluateSummary: klein, manifold onderdeel op het bed is OK", () => {
  const r = evaluateSummary(summary([40, 30, 10]));
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.size, [40, 30, 10]);
});

test("evaluateSummary: te groot voor de H2D", () => {
  const r = evaluateSummary(summary([400, 30, 10]));
  assert.ok(r.problems.some((p) => p.includes("Te groot")));
});

test("evaluateSummary: gedraaid past wel (x en y verwisseld)", () => {
  const r = evaluateSummary(summary([H2D.y, H2D.x, 10]));
  assert.deepEqual(r.problems, []);
});

test("evaluateSummary: niet manifold en zwevend worden gemeld", () => {
  const r = evaluateSummary(summary([10, 10, 10], [0, 0, 5], false));
  assert.ok(r.problems.some((p) => p.includes("manifold")));
  assert.ok(r.problems.some((p) => p.includes("z=5")));
});

test("evaluateSummary: lege geometrie", () => {
  const r = evaluateSummary({});
  assert.ok(r.problems[0].includes("Geen geometrie"));
});

test("extractParams leest parameters tot het verborgen blok, ook na include", () => {
  const src = [
    "include <BOSL2/std.scad>",
    "breedte = 40; // [20:1:80] Breedte in mm",
    "naam = \"JUICT\";",
    "/* [Verborgen] */",
    "eps = 0.01;",
  ].join("\n");
  assert.deepEqual(extractParams(src).map((p) => p.name), ["breedte", "naam"]);
  assert.equal(extractParams(src)[0].comment, "[20:1:80] Breedte in mm");
});

test("zeven aanzichten, waaronder iso en onder", () => {
  assert.equal(Object.keys(VIEWS).length, 7);
  assert.ok(VIEWS.iso && VIEWS.onder);
});

test("tolerantie-testplaatje heeft parameters", () => {
  const src = readFileSync(resolve(skillDir, "templates", "tolerantie-testplaatje.scad"), "utf8");
  assert.ok(extractParams(src).some((p) => p.name === "speling"));
});

test("plugin.json klopt", () => {
  const plugin = JSON.parse(readFileSync(resolve(pluginDir, ".claude-plugin", "plugin.json"), "utf8"));
  assert.equal(plugin.name, "3d-ontwerpen");
  assert.ok(plugin.description.length > 20);
});

test("marketplace.json heeft een 3d-ontwerpen entry", () => {
  const markt = JSON.parse(readFileSync(resolve(repoRoot, ".claude-plugin", "marketplace.json"), "utf8"));
  const entry = markt.plugins.find((p) => p.name === "3d-ontwerpen");
  assert.ok(entry);
  assert.equal(entry.source, "./plugins/3d-ontwerpen");
});

test("README heeft een tabelrij voor 3d-ontwerpen", () => {
  const readme = readFileSync(resolve(repoRoot, "README.md"), "utf8");
  assert.ok(readme.includes("| `3d-ontwerpen` |"));
});

test("SKILL.md heeft frontmatter met name en description", () => {
  const inhoud = readFileSync(resolve(skillDir, "SKILL.md"), "utf8");
  assert.match(inhoud, /^---\r?\nname: 3d-ontwerpen\r?\n/);
  assert.match(inhoud, /\ndescription: .{40,}/);
});
