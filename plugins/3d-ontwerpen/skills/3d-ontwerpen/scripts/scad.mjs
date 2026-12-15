#!/usr/bin/env node
// scad.mjs: OpenSCAD-hulpmiddel voor de JUICT-skill 3d-ontwerpen.
// Gebruikt een lokaal geïnstalleerde OpenSCAD (env OPENSCAD, PATH of Program Files).
// Zonder GPU/OpenGL rendert preview in software via render-stl.mjs. Geen npm-dependencies, Node 18+.
//
// Commando's:
//   setup                         BOSL2 ophalen in ./lib (vastgepind op BOSL2_COMMIT)
//   check   <bestand.scad> [-D k=v ...]   syntax, waarschuwingen, maten, manifold, H2D-bouwvolume
//   preview <bestand.scad> [uitmap] [-D k=v ...]  zeven aanzichten als PNG (moet je zelf bekijken)
//   export  <bestand.scad> <uit.stl|uit.3mf> [-D k=v ...]
//   params  <bestand.scad>        Customizer-parameters bovenin het bestand tonen
//
// Aanpak van de render-lus is geïnspireerd op mitsuhiko/agent-stuff skills/openscad (Apache-2.0).

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { renderStlToPng } from "./render-stl.mjs";

export const BOSL2_REPO = "https://github.com/BelfrySCAD/BOSL2.git";
export const BOSL2_COMMIT = process.env.BOSL2_COMMIT || "5bde1b6";

// Bambu Lab H2D: 350 x 320 x 325 mm met één nozzle. Bij prints met beide nozzles is het
// gedeelde gebied kleiner; controleer dat in de slicer. Bron: Bambu Lab-specificaties H2D.
export const H2D = { x: 350, y: 320, z: 325 };

export const VIEWS = {
  iso: [55, 0, 25],
  voor: [90, 0, 0],
  achter: [90, 0, 180],
  links: [90, 0, 270],
  rechts: [90, 0, 90],
  boven: [0, 0, 0],
  onder: [180, 0, 0],
};

const cwd = process.cwd();
const libDir = resolve(process.env.JUICT3D_LIB || join(cwd, "lib"));

// Zoekt een werkende OpenSCAD: env OPENSCAD, dan PATH, dan de standaard installatiemappen
// van winget (OpenSCAD.OpenSCAD.Nightly) en de reguliere installer.
const CANDIDATES = process.platform === "win32"
  ? ["C:/Program Files/OpenSCAD (Nightly)/openscad.com", "C:/Program Files/OpenSCAD/openscad.com"]
  : ["/usr/bin/openscad", "/usr/local/bin/openscad", "/Applications/OpenSCAD.app/Contents/MacOS/OpenSCAD"];

let cachedOpenscad;
export function findOpenscad() {
  if (cachedOpenscad !== undefined) return cachedOpenscad;
  const works = (bin) => bin && spawnSync(bin, ["--version"], { encoding: "utf8" }).status === 0;
  const list = [];
  if (process.env.OPENSCAD) list.push(process.env.OPENSCAD);
  const probe = spawnSync(process.platform === "win32" ? "where" : "which", ["openscad"], { encoding: "utf8" });
  if (probe.status === 0) list.push(...probe.stdout.split(/\r?\n/).filter(Boolean));
  list.push(...CANDIDATES.filter((c) => existsSync(c)));
  cachedOpenscad = list.find(works) || null;
  return cachedOpenscad;
}

function toPosixRel(p) {
  const rel = relative(cwd, resolve(p));
  if (rel.startsWith("..") || isAbsolute(rel)) {
    throw new Error(`Pad ${p} ligt buiten de werkmap ${cwd}. Start scad.mjs vanuit de map van je ontwerpen.`);
  }
  return rel.split(sep).join("/");
}

// Draait OpenSCAD met de gegeven argumenten. Paden in args moeten relatief zijn t.o.v. cwd.
export function runOpenscad(args) {
  const bin = findOpenscad();
  if (!bin) {
    throw new Error(
      "Geen werkende OpenSCAD gevonden. Installeer: winget install --id OpenSCAD.OpenSCAD.Nightly -e " +
        "--version 2026.11.20 --scope machine (als administrator). Zie REFERENCE.md, sectie Installatie.",
    );
  }
  const env = { ...process.env, OPENSCADPATH: libDir };
  const r = spawnSync(bin, args, { encoding: "utf8", env, maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw r.error;
  return { status: r.status, stdout: r.stdout || "", stderr: r.stderr || "", engine: bin };
}

function splitDefines(rest) {
  const defines = [];
  const pos = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === "-D") defines.push("-D", rest[++i]);
    else if (rest[i].startsWith("-D")) defines.push("-D", rest[i].slice(2));
    else pos.push(rest[i]);
  }
  return { defines, pos };
}

function warningsFrom(stderr) {
  return stderr
    .split(/\r?\n/)
    .filter((l) => /^(WARNING|ERROR|TRACE)|DEPRECATED/i.test(l.trim()))
    .map((l) => l.trim());
}

export function evaluateSummary(summary, volume = H2D) {
  const problems = [];
  const g = summary && summary.geometry;
  if (!g || !g.bounding_box) {
    problems.push("Geen geometrie: het model is leeg of rendert niet.");
    return { problems, size: null };
  }
  const size = g.bounding_box.size.map((n) => Math.round(n * 100) / 100);
  if (g.simple === false) problems.push("Model is niet manifold (niet 'simple'): controleer booleans en overlappende vlakken.");
  const [x, y, z] = size;
  const fits = (x <= volume.x && y <= volume.y) || (y <= volume.x && x <= volume.y);
  if (!fits || z > volume.z) {
    problems.push(`Te groot voor de H2D: ${x} x ${y} x ${z} mm, max ${volume.x} x ${volume.y} x ${volume.z} mm.`);
  }
  if (g.bounding_box.min && Math.abs(g.bounding_box.min[2]) > 0.001) {
    problems.push(`Onderkant ligt op z=${g.bounding_box.min[2]}, niet op 0. Leg het onderdeel op het bed (BOSL2: anchor=BOTTOM).`);
  }
  return { problems, size };
}

function cmdSetup() {
  if (existsSync(join(libDir, "BOSL2", "std.scad"))) {
    console.log(`BOSL2 staat al in ${join(libDir, "BOSL2")}`);
    return 0;
  }
  mkdirSync(libDir, { recursive: true });
  const target = join(libDir, "BOSL2");
  let r = spawnSync("git", ["clone", "--quiet", BOSL2_REPO, target], { stdio: "inherit" });
  if (r.status !== 0) return r.status;
  r = spawnSync("git", ["-C", target, "checkout", "--quiet", BOSL2_COMMIT], { stdio: "inherit" });
  if (r.status !== 0) return r.status;
  console.log(`BOSL2 ${BOSL2_COMMIT} staat in ${target}`);
  return 0;
}

function cmdCheck(file, defines) {
  const rel = toPosixRel(file);
  const tmp = ".scad-check.stl";
  const r = runOpenscad(["--backend=Manifold", "--hardwarnings", "--summary=all", "--summary-file", "-", "-o", tmp, ...defines, rel]);
  rmSync(join(cwd, tmp), { force: true });
  const warnings = warningsFrom(r.stderr);
  let summary = null;
  const m = r.stdout.match(/\{[\s\S]*\}/);
  if (m) {
    try { summary = JSON.parse(m[0]); } catch { /* blijft null */ }
  }
  const { problems, size } = evaluateSummary(summary);
  console.log(`OpenSCAD: ${r.engine}`);
  if (!summary) console.log(r.stderr.trim().split(/\r?\n/).slice(-8).join("\n"));
  if (size) console.log(`Afmetingen (x, y, z): ${size.join(" x ")} mm`);
  if (summary?.geometry) console.log(`Manifold: ${summary.geometry.simple ? "ja" : "NEE"}, facets: ${summary.geometry.facets}`);
  for (const w of warnings) console.log(`  ! ${w}`);
  for (const p of problems) console.log(`  ✗ ${p}`);
  const ok = r.status === 0 && warnings.length === 0 && problems.length === 0;
  console.log(ok ? "Check OK" : "Check NIET OK");
  return ok ? 0 : 1;
}

function cmdPreview(file, outDir, defines) {
  const rel = toPosixRel(file);
  const name = basename(file, extname(file));
  const dir = outDir || join(dirname(resolve(file)), "..", "renders", name);
  mkdirSync(dir, { recursive: true });
  const relDir = toPosixRel(dir);
  const made = [];
  let software = false;
  for (const [view, [rx, ry, rz]] of Object.entries(VIEWS)) {
    const out = `${relDir}/${name}-${view}.png`;
    if (!software) {
      const r = runOpenscad([
        "--backend=Manifold", "--render", "--imgsize=1000,800", "--viewall", "--autocenter",
        `--camera=0,0,0,${rx},${ry},${rz},0`, "--colorscheme=Tomorrow", "--projection=o",
        ...defines, "-o", out, rel,
      ]);
      if (r.status === 0) { made.push(resolve(cwd, out)); continue; }
      const log = `${r.stderr}${r.stdout}`;
      if (!/FBO|OpenGL|OffscreenView|Framebuffer/i.test(log)) {
        console.error(`Render ${view} mislukt (exit ${r.status}):\n${log}`);
        return 1;
      }
      // Geen GPU/OpenGL (cloud-pc, RDP): STL exporteren en in software renderen.
      software = true;
      console.log("Geen OpenGL beschikbaar: renders in software (render-stl.mjs).");
      const e = runOpenscad(["--backend=Manifold", ...defines, "-o", `${relDir}/.preview.stl`, rel]);
      if (e.status !== 0) { console.error(e.stderr); return 1; }
    }
    renderStlToPng(join(cwd, relDir, ".preview.stl"), resolve(cwd, out), [rx, ry, rz]);
    made.push(resolve(cwd, out));
  }
  if (software) rmSync(join(cwd, relDir, ".preview.stl"), { force: true });
  console.log("Bekijk ALLE onderstaande afbeeldingen voordat je het ontwerp oplevert:");
  for (const p of made) console.log(p);
  return 0;
}

function cmdExport(file, out, defines) {
  const ext = extname(out).toLowerCase();
  if (![".stl", ".3mf"].includes(ext)) {
    console.error("Exporteer naar .stl of .3mf. OpenSCAD kan geen STEP maken.");
    return 1;
  }
  mkdirSync(dirname(resolve(out)), { recursive: true });
  const r = runOpenscad(["--backend=Manifold", ...defines, "-o", toPosixRel(out), toPosixRel(file)]);
  process.stderr.write(warningsFrom(r.stderr).map((w) => `  ! ${w}\n`).join(""));
  if (r.status !== 0) {
    console.error(r.stderr);
    return 1;
  }
  console.log(`Geëxporteerd: ${resolve(out)}`);
  return 0;
}

export function extractParams(src) {
  const params = [];
  for (const line of src.split(/\r?\n/)) {
    if (/^\s*(module|function)\b/.test(line) || /\[\s*(Verborgen|Hidden)\s*\]/i.test(line)) break;
    const m = line.match(/^\s*([A-Za-z_]\w*)\s*=\s*([^;]+);\s*(?:\/\/\s*(.*))?$/);
    if (m) params.push({ name: m[1], value: m[2].trim(), comment: (m[3] || "").trim() });
  }
  return params;
}

function cmdParams(file) {
  const params = extractParams(readFileSync(file, "utf8"));
  if (!params.length) console.log("Geen parameters gevonden bovenin het bestand.");
  for (const p of params) console.log(`${p.name} = ${p.value}${p.comment ? `   // ${p.comment}` : ""}`);
  return 0;
}

function usage() {
  console.log(`Gebruik: node scad.mjs <setup|check|preview|export|params> ...
  setup
  check   <bestand.scad> [-D naam=waarde ...]
  preview <bestand.scad> [uitmap] [-D naam=waarde ...]
  export  <bestand.scad> <uit.stl|uit.3mf> [-D naam=waarde ...]
  params  <bestand.scad>
Start vanuit je werkmap (met submap lib/ voor BOSL2).`);
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  const { defines, pos } = splitDefines(rest);
  try {
    switch (cmd) {
      case "setup": return cmdSetup();
      case "check": return pos[0] ? cmdCheck(pos[0], defines) : (usage(), 2);
      case "preview": return pos[0] ? cmdPreview(pos[0], pos[1], defines) : (usage(), 2);
      case "export": return pos[0] && pos[1] ? cmdExport(pos[0], pos[1], defines) : (usage(), 2);
      case "params": return pos[0] ? cmdParams(pos[0]) : (usage(), 2);
      default: usage(); return cmd ? 2 : 0;
    }
  } catch (e) {
    console.error(e.message);
    return 1;
  }
}

if (process.argv[1] && basename(process.argv[1]) === "scad.mjs") {
  main(process.argv.slice(2)).then((code) => process.exit(code));
}
