# Lessons learned 3d-ontwerpen

| Datum | Wat ging mis of viel op | Wat werkt | Waarom |
|---|---|---|---|
| 2026-12-15 | `winget` heeft alleen OpenSCAD 2021.01 als stable | Nightly of 2026.11-RC gebruiken | 2021.01 heeft geen Manifold-backend en geen kleur-3MF. |
| 2026-12-15 | BOSL2 `screw_hole()`, `knuckle_hinge()`, `snap_pin()` "unknown module" | `include <BOSL2/screws.scad>`, `hinges.scad`, `joiners.scad` naast `std.scad` | `std.scad` neemt die bestanden niet mee. |
| 2026-12-15 | Portable OpenSCAD in `%LOCALAPPDATA%` en `winget install` van de nieuwste nightly (2026.12.14): "Toegang geweigerd" / 0x80070005, ook als administrator | Een iets oudere nightly: `--version 2026.11.20` + `winget pin` | Defender ASR-regel 01443614 (prevalence/age) blokkeert builds die nog nauwelijks verspreid zijn. Zichtbaar als event 1121 in het Defender-logboek. Niet omzeilen. |
| 2026-12-15 | `preview` op een cloud-pc: "Framebuffer Objects not supported", lege PNG's | Automatische terugval op `render-stl.mjs` | Geen GPU/OpenGL in de sessie. Op een laptop met GPU rendert OpenSCAD zelf. |
| 2026-12-17 | De Bambuddy-MCP heeft geen upload-tool (`import_file` is alleen voor Manyfold) | `scripts/bambuddy.mjs upload`, met de sleutel uit de MCP-config | Uploaden is een multipart-POST op `/api/v1/library/files/`; die route zit niet in de MCP. |
| 2026-12-17 | `check_plate_empty` gaf `is_empty: true` met confidence 0 | Gebruiker laten bevestigen dat het plateau leeg is | Zonder kalibratie met een leeg plateau (`needs_calibration: true`) zegt de cameracheck niets. |
| 2026-12-17 | Eerste support-test duurde bijna een uur; gebruiker stopte hem | Testmodellen zo klein dat de print onder een kwartier blijft (T-vorm 20 × 6 × 12 mm: 11 min) | Een test moet snel antwoord geven. |
| 2026-12-17 | HMS `0x2000e` (severity 2) komt terug na `clear_hms_errors` | Negeren bij de go/no-go; printerfirmware updaten (01.03.00.00 → 01.04.20.00) | Volledige code `0500_0300_0002_000E`: de AMS heeft nieuwere firmware dan de printer. De printer meldt het elke statusronde opnieuw. |
| 2026-12-17 | Onbekende sleutels in `process_overrides` geven geen fout | Sleutels vooraf checken met `get_preset_values`, achteraf met `bambuddy.mjs inspect` | Bambuddy gooit ze stil weg en logt alleen op de server. |
| 2026-12-17 | Overrides kunnen stil vervallen bij 3MF | STL uploaden en `used_embedded_settings` controleren | Bij een slicerfout op een 3MF valt Bambuddy terug op de ingebedde instellingen van het bestand. |
| 2026-12-19 | Bestaande `.gcode.3mf` vroeg zwart PLA; print kwam rood uit de AMS | `ams_mapping` zelf invullen, vooraf `nozzle_id` (filament-requirements) naast `ams_extruder_map`/`extruder_slots` (printerstatus) leggen, na `add_to_queue` `color_substitutions` checken | Het bestand gebruikte extruder 0, de zwarte externe spoel (254) hing aan extruder 1. Bambuddy's automapping pakte stil de eerste PLA (rood) die extruder 0 wel bereikt. |
