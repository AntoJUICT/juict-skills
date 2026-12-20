# Printen op de H2D via Bambuddy

Status van 17-12-2026. ✅ = zelf gezien in Bambuddy of in de slicer-broncode (OrcaSlicer en BambuStudio `src/libslic3r/PrintConfig.cpp`), 📄 = uit documentatie, wiki of forum, niet zelf getest.

Bambuddy slicet met de **OrcaSlicer**-sidecar. Gebruik dus OrcaSlicer-sleutelnamen.

## Process-sleutels

Onbekende sleutels of waarden in `process_overrides` gooit Bambuddy **stil weg** (alleen in het serverlog) ✅. Controleer daarom elke sleutel eerst tegen het preset: `get_preset_values` met `{source:"standard", id:"0.20mm Standard @BBL H2D"}` geeft alle sleutels met hun huidige waarde. Na het slicen bevestigt `bambuddy.mjs inspect` wat er echt gebruikt is.

Standaardwaarden van `0.20mm Standard @BBL H2D` ✅: `wall_loops` 2, `top_shell_layers` 5, `bottom_shell_layers` 3, `sparse_infill_density` 15%, `sparse_infill_pattern` grid, `enable_support` 0, `support_type` tree(auto), `support_threshold_angle` 30, `support_top_z_distance` 0.2, `support_object_xy_distance` 0.35, `brim_width` 5, `brim_object_gap` 0.1, `elefant_foot_compensation` 0.15, `seam_position` aligned.

### Per doel

| Doel | `process_preset` | `process_overrides` |
|---|---|---|
| Snelle test (< 15 min) | `0.20mm Standard @BBL H2D` | `{"sparse_infill_density": "10%"}`; model klein houden |
| Functioneel sterk (beugels, houders) | `0.20mm Standard @BBL H2D` | `{"wall_loops": 4, "sparse_infill_density": "30%", "sparse_infill_pattern": "gyroid", "top_shell_layers": 6, "bottom_shell_layers": 4}` |
| Maatvast (passing, klikdelen) | `0.16mm Standard @BBL H2D` | `{"wall_loops": 3, "precise_outer_wall": 1, "seam_position": "back"}` |
| Mooi zichtwerk | `0.16mm Standard @BBL H2D` | `{"ironing_type": "top", "seam_position": "back"}` |

Sterkte komt uit **wanden**, niet uit infill: meer perimeters is bij gelijk gewicht ongeveer 22% sterker, boven 30% infill wint je weinig 📄 (CNC Kitchen). Lagen splijten het makkelijkst: leg de belasting langs de lagen, zet een beugel op zijn kant zodat de buigrichting niet over de laagnaden loopt.

Gaten: corrigeer óf in het ontwerp (0,20 mm speling per zijde) óf met `xy_hole_compensation`, nooit allebei 📄.

### Waarden die verschillen tussen slicers ✅

- Rechtlijnige infill heet in OrcaSlicer `rectilinear`, in BambuStudio `zig-zag`. Veilig in beide: `grid, gyroid, cubic, adaptivecubic, lightning, honeycomb, 3dhoneycomb, triangles, crosshatch, concentric`.
- Organische support-stijl: OrcaSlicer `organic`, BambuStudio `tree_organic`.
- `seam_position`: `nearest, aligned, back, random` (`aligned_back` alleen OrcaSlicer).
- `ironing_type`: `no ironing` (met spatie), `top, topmost, solid`.
- `brim_type`: `auto_brim, brim_ears, outer_only, inner_only, outer_and_inner, no_brim`.
- Snelheden en accelerations zijn op de H2D lijsten van 7 waarden (per extruder-variant). Niet overriden.

## Support

- Aanzetten: `{"enable_support": 1, "support_type": "tree(auto)", "support_threshold_angle": 30}` ✅ (getest, 17-12).
- Tree voor organische vormen en kleine contactpunten, makkelijker te verwijderen; `normal(auto)` voor grote vlakke overhangen 📄.
- Zelfde materiaal voor object en support: `support_top_z_distance` gelijk aan de laaghoogte (0.2) 📄.
- `support_on_build_plate_only: 1` als support op het model zelf littekens geeft.
- **PLA en PETG als elkaars interface** (H2D, twee nozzles) 📄 [Bambu wiki](https://wiki.bambulab.com/en/filament-acc/filament/h2d-pla-and-petg-mutual-support): alleen de interface in het andere materiaal (`support_interface_filament` = index van het tweede filament, `support_filament` = 0). Alleen Bambu PLA Basic met PETG Basic/HF. PLA onder PETG: PLA op 230 °C, bed 60 °C, deur of deksel open. Nog niet getest bij JUICT.

## Plaat, hechting en materiaal 📄

Bron: [Bambu-materiaaltabel](https://wiki.bambulab.com/en/general/filament-guide-material-table), [droogtabel](https://wiki.bambulab.com/en/filament-acc/filament/dry-filament).

| Materiaal | Plaat (`bed_type`) | Behuizing | Drogen | Let op |
|---|---|---|---|---|
| PLA | Textured PEI of Smooth PEI (`High Temp Plate`), 45-65 °C | deur/deksel open | 50 °C, 8 u | |
| PETG | Textured PEI; op Smooth PEI lijm als lossingslaag. Niet op Cool Plate | dicht, open bij bed > 60 °C | 60-65 °C, 8 u | |
| ABS/ASA | Textured PEI of Engineering, 90-100 °C | dicht, kamerverwarming | 75-85 °C, 8 u | brim; AMS 2 Pro droogt maar tot 65 °C |
| TPU | Textured PEI | | 70 °C, 8 u, verplicht | via de externe spoel op de rechter nozzle, niet door de AMS |
| PA/PC, CF/GF | Engineering met lijm | dicht, verwarmd | hoog | geharde nozzle verplicht; vezels slijten de AMS |

Brim (`brim_type: "outer_only"`, `brim_width` 5-8) bij hoge smalle delen, klein contactvlak, en altijd bij ABS/ASA/PA. Olifantenvoet: `elefant_foot_compensation` 0.15 (staat al in het preset) of 0,5 mm afschuining in het ontwerp.

Vraag welke plaat er ligt als je het niet weet. Bij JUICT ligt standaard **Textured PEI** ✅.

## H2D: twee nozzles

- `filament_map` per filament: 1 = links, 2 = rechts, 0 = Bambuddy kiest op basis van de geladen spoelen ✅. Bambuddy zet de slicer zelf in Manual-modus. De rechter nozzle is de hoofdextruder ✅.
- **Elke filamentbron hangt aan één extruder** ✅ (19-12-2026). `get_printer_status` laat het zien: `ams_extruder_map` (bij JUICT `{"0":0}`: AMS 0 aan extruder 0) en `extruder_slots` (de externe spoel 254 hing aan extruder 1). In een gesliced bestand staat per filament een `nozzle_id` (`get_library_file_filament_requirements`). Een spoel aan de andere extruder kan dat filament niet leveren. Bambuddy kiest dan zonder melding een spoel van hetzelfde type in een andere kleur en zet dat alleen in `color_substitutions` van het wachtrij-item.
- Bouwvolume met beide nozzles in één print: 300 × 320 × 320 mm; met één nozzle 325 mm breed 📄.
- Een prime tower (`enable_prime_tower`, 60 mm breed) staat standaard aan bij meer filamenten. Elke wissel kost tijd en purge; houd materialen met een groot temperatuurverschil op een eigen nozzle 📄.
- Bekende problemen 📄: nozzle-offsetkalibratie faalt bij filamentresten op nozzle of bed (HMS 0300-4010); bij PLA+PLA gelijke temperatuurprofielen gebruiken, anders blijft de nozzle na een wissel soms heet; de rechter nozzle purget veel.

## Bambuddy: wat de tools en opties doen ✅

Uit de Bambuddy-broncode (maziggy/bambuddy, 17-12-2026) en de live omgeving.

**Slicen**
- STL gebruiken, geen 3MF uit OpenSCAD: bij een slicerfout op een 3MF valt Bambuddy stil terug op de ingebedde instellingen en vervallen je overrides. Controleer altijd `used_embedded_settings: false` in het `get_slice_job`-resultaat.
- Een onbekende filamentpreset slicet met PLA-standaarden en geeft alleen een waarschuwing. Controleer `filament_settings_id` in de inspect-uitvoer.
- Volgorde van instellingen: preset → support uit de 3MF (alleen aanzetten) → `design_overrides` → `process_overrides` (wint).

**Wachtrij** (`add_to_queue`)

| Optie | Waarde | Waarom |
|---|---|---|
| `cost_center_id` | id uit `get_my_cost_centers` | Verplicht sinds facturatie aan staat (18-12-2026); zakelijk of privé, vraag de gebruiker |
| `manual_start` | `true` | Het item wacht tot je `start_queue_item` aanroept; dat is de akkoordpoort |
| `ams_mapping` | `ams × 4 + slot`, extern `254`/`255` | Juiste spoel. Altijd zelf invullen; leeg = Bambuddy kiest, en vervangt dan stil de kleur als de gewenste spoel niet aan de juiste extruder hangt |
| `require_previous_success` | `true` | Slaat over als de vorige print op die printer mislukte |
| `confirm_outcome` | `true` | Vraagt na afloop goed/afgekeurd; voedt de foutanalyse |
| `layer_inspect` | `true` | Eerste-laaginspectie van de printer |
| `timelapse` | `true` bij een nieuw ontwerp | Terugkijken bij problemen |
| `bed_levelling`, `flow_cali`, `nozzle_offset_cali` | `auto` | Zolang er geen K-profielen zijn kalibreert de printer zelf |
| `vibration_cali` | `true` | Standaard |
| `skip_filament_check` | `false`, altijd | |
| `clears_plate`, `auto_off_after` | `false` | Geen plaatwisselaar, geen smart plug |

Na `add_to_queue`: controleer `waiting_reason` en `filament_short` in het antwoord, en `color_substitutions` via `get_queue_item` (gevuld = Bambuddy heeft een andere kleur gekozen dan het bestand vraagt). Niet `print_library_file` of `reprint_archive` gebruiken: legacy en zonder kostenplaats.

**Plaatcheck**: `check_plate_empty` is een pixelvergelijking met maximaal vijf foto's van een leeg bed, drempel 1% verschil. Zonder kalibratie zegt hij altijd "leeg" (`needs_calibration: true`). Ook gekalibreerd noemt de maker hem onbetrouwbaar (issue #1214). Hooguit een extra signaal; de gebruiker bevestigt altijd zelf. Status: `get_plate_detection_status`.

**Preflight-data**
- `get_inventory_remain` (printer_id): resterende grammen per slot. Vergelijk met `filament_used_g` uit de slice plus 15% marge.
- `get_ams_history` (printer_id, ams 0): vochtigheid. Boven 40% bij een lange print of veel support: voorstellen eerst te drogen (`get_drying_plan` geeft temperatuur en tijd per materiaal).
- `get_maintenance_summary` en `get_all_maintenance_overview`: meld onderhoud dat binnen de printduur vervalt (bijvoorbeeld "Clean Build Plate").
- `get_archive_stats`: echte printtijd is gemiddeld ongeveer 105% van de schatting (17-12).

**Na de print**
- `get_print_log` en `list_archives`: status, `failure_reason`, eindfoto en echte duur.
- `analyze_failures` (printer_id, days): faalpercentage en oorzaken.
- `get_printable_objects` tijdens een print: objecten met id, voor `skip_objects` als één object mislukt (destructief, eerst vragen).

**HMS-codes**: `printer_overview` toont alleen het lage deel van de code; `get_printer_status` geeft `full_code`. `lookup` is géén HMS-zoeker (dat is de 3DFP-filamentzoeker). Bekend:
- `0500_0300_0002_000E` (`0x2000e`, warning): een module (AMS) heeft nieuwere firmware dan de printer. Onschuldig; verdwijnt na een printer-firmware-update. Negeren bij de go/no-go.

**Faaldetectie**: de printer-AI van de H2D (spaghetti, clumping, pileup, airprint) staat aan met halt op medium. Obico en OctoEverywhere staan uit.
