#!/usr/bin/env node
// bambuddy.mjs: bestanden uploaden naar en sliceresultaten controleren in Bambuddy.
// Al het andere (slicen, wachtrij, printerstatus) gaat via de Bambuddy-MCP; die heeft geen
// upload en geen G-code-inspectie, daarvoor is dit script. Geen npm-dependencies, Node 18+.
//
// Commando's:
//   upload <bestand.stl|.3mf> [folder_id]   zet een bestand in de library, geeft het id terug
//   inspect <library_file_id>               telt de G-code-features (Support, Bridge, ...) en
//                                           toont de gebruikte profielen en supportinstellingen
//
// Sleutel en adres komen uit de MCP-config van Claude Code (~/.claude.json, mcpServers.bambuddy),
// zodat er geen tweede kopie van de API-sleutel nodig is. De sleutel wordt nooit afgedrukt.

import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { inflateRawSync } from "node:zlib";

// Leest url en headers van de bambuddy-MCP-server uit een Claude Code-config.
export function bambuddyConfig(config) {
  const server = config?.mcpServers?.bambuddy;
  if (!server?.url) throw new Error("Geen bambuddy-MCP gevonden in ~/.claude.json (mcpServers.bambuddy).");
  return { base: new URL(server.url).origin, headers: server.headers || {} };
}

function loadConfig() {
  return bambuddyConfig(JSON.parse(readFileSync(join(homedir(), ".claude.json"), "utf8")));
}

// Telt '; FEATURE: X'-regels en leest een paar instellingen uit de G-code-kop.
export function inspectGcode(text) {
  const features = {};
  for (const m of text.matchAll(/^; FEATURE: (.+)$/gm)) features[m[1]] = (features[m[1]] || 0) + 1;
  const settings = {};
  for (const k of ["enable_support", "support_type", "support_threshold_angle", "curr_bed_type",
    "print_settings_id", "filament_settings_id", "filament_colour", "printer_settings_id"]) {
    const m = text.match(new RegExp(`^; ${k} = (.*)$`, "m"));
    if (m) settings[k] = m[1].trim();
  }
  return { features, settings, hasSupport: (features["Support"] || 0) > 0 };
}

// Minimale zip-lezer: haalt de eerste .gcode uit een .gcode.3mf (centrale directory).
export function gcodeFromZip(buf) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error("Geen geldig 3MF/zip-bestand.");
  let p = buf.readUInt32LE(eocd + 16);
  const count = buf.readUInt16LE(eocd + 10);
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28), extra = buf.readUInt16LE(p + 30), comment = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen);
    if (name.endsWith(".gcode")) {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + size);
      return (method === 8 ? inflateRawSync(data) : data).toString("utf8");
    }
    p += 46 + nameLen + extra + comment;
  }
  throw new Error("Geen .gcode in dit bestand; is het al gesliced?");
}

async function upload(file, folderId) {
  const { base, headers } = loadConfig();
  const form = new FormData();
  form.append("file", new Blob([readFileSync(file)]), basename(file));
  if (folderId) form.append("folder_id", String(folderId));
  const res = await fetch(`${base}/api/v1/library/files/`, { method: "POST", headers, body: form });
  if (!res.ok) throw new Error(`Upload mislukt: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  const d = await res.json();
  console.log(JSON.stringify({ id: d.id, filename: d.filename, file_type: d.file_type }));
}

async function inspect(id) {
  const { base, headers } = loadConfig();
  const res = await fetch(`${base}/api/v1/library/files/${id}/download`, { headers });
  if (!res.ok) throw new Error(`Download mislukt: HTTP ${res.status}`);
  const r = inspectGcode(gcodeFromZip(Buffer.from(await res.arrayBuffer())));
  console.log(JSON.stringify(r, null, 2));
}

const isMain = process.argv[1] && import.meta.url.endsWith(basename(process.argv[1]));
if (isMain) {
  const [cmd, a, b] = process.argv.slice(2);
  const run = cmd === "upload" && a ? upload(a, b) : cmd === "inspect" && a ? inspect(a) : null;
  if (!run) {
    console.error("Gebruik: bambuddy.mjs upload <bestand> [folder_id] | inspect <library_file_id>");
    process.exit(2);
  }
  run.catch((e) => { console.error(e.message); process.exit(1); });
}
