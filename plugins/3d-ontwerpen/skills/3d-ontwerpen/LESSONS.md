# Lessons learned 3d-ontwerpen

| Datum | Wat ging mis of viel op | Wat werkt | Waarom |
|---|---|---|---|
| 2026-12-15 | `winget` heeft alleen OpenSCAD 2021.01 als stable | Nightly of 2026.11-RC gebruiken | 2021.01 heeft geen Manifold-backend en geen kleur-3MF. |
| 2026-12-15 | BOSL2 `screw_hole()`, `knuckle_hinge()`, `snap_pin()` "unknown module" | `include <BOSL2/screws.scad>`, `hinges.scad`, `joiners.scad` naast `std.scad` | `std.scad` neemt die bestanden niet mee. |
| 2026-12-15 | Portable OpenSCAD in `%LOCALAPPDATA%` en `winget install` van de nieuwste nightly (2026.12.14): "Toegang geweigerd" / 0x80070005, ook als administrator | Een iets oudere nightly: `--version 2026.11.20` + `winget pin` | Defender ASR-regel 01443614 (prevalence/age) blokkeert builds die nog nauwelijks verspreid zijn. Zichtbaar als event 1121 in het Defender-logboek. Niet omzeilen. |
| 2026-12-15 | `preview` op een cloud-pc: "Framebuffer Objects not supported", lege PNG's | Automatische terugval op `render-stl.mjs` | Geen GPU/OpenGL in de sessie. Op een laptop met GPU rendert OpenSCAD zelf. |
