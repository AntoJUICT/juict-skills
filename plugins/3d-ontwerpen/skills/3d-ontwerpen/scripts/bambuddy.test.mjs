import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { bambuddyConfig, gcodeFromZip, inspectGcode } from "./bambuddy.mjs";

const gcode = [
  "; enable_support = 1",
  "; support_type = tree(auto)",
  "; curr_bed_type = Textured PEI Plate",
  "; FEATURE: Outer wall",
  "; FEATURE: Support",
  "; FEATURE: Support",
  "",
].join("\n");

// Bouwt een zip met één gedeflate bestand, zoals een .gcode.3mf.
function zip(name, text) {
  const data = deflateRawSync(Buffer.from(text));
  const n = Buffer.from(name);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8);
  local.writeUInt32LE(data.length, 18); local.writeUInt16LE(n.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10);
  central.writeUInt32LE(data.length, 20); central.writeUInt16LE(n.length, 28);
  const cdOffset = local.length + n.length + data.length;
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(46 + n.length, 12); eocd.writeUInt32LE(cdOffset, 16);
  return Buffer.concat([local, n, data, central, n, eocd]);
}

test("inspectGcode: telt features en leest supportinstellingen", () => {
  const r = inspectGcode(gcode);
  assert.equal(r.features.Support, 2);
  assert.equal(r.hasSupport, true);
  assert.equal(r.settings.support_type, "tree(auto)");
});

test("inspectGcode: zonder support", () => {
  assert.equal(inspectGcode("; FEATURE: Outer wall\n").hasSupport, false);
});

test("gcodeFromZip: haalt de G-code uit een .gcode.3mf", () => {
  assert.equal(gcodeFromZip(zip("Metadata/plate_1.gcode", gcode)), gcode);
});

test("bambuddyConfig: leest url en headers uit de MCP-config", () => {
  const c = bambuddyConfig({ mcpServers: { bambuddy: { url: "https://bambuddy.example/mcp", headers: { Authorization: "x" } } } });
  assert.equal(c.base, "https://bambuddy.example");
  assert.equal(c.headers.Authorization, "x");
  assert.throws(() => bambuddyConfig({}), /Geen bambuddy-MCP/);
});
