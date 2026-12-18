# Referentie 3d-ontwerpen

Status van 15-12-2026. ✅ = zelf gemeten of uitgevoerd, 📄 = uit documentatie of bron, niet zelf getest.

## Installatie

**OpenSCAD via winget, vaste versie 2026.11.20** ✅
Als administrator:

```powershell
winget install --id OpenSCAD.OpenSCAD.Nightly -e --version 2026.11.20 --scope machine
winget pin add --id OpenSCAD.OpenSCAD.Nightly --version 2026.11.20
```

Waarom deze versie: op JUICT-werkplekken staat de Defender ASR-regel *Block executable files from running unless they meet a prevalence, age, or trusted list criterion* (`01443614-cd74-433a-b99e-2ecdc07bfc25`) aan. Die blokkeert nightly-builds van een paar dagen oud (2026.12.14 werd geblokkeerd, 2026.11.20 niet). De pin voorkomt dat `winget upgrade` een te nieuwe build binnenhaalt. Wil je later naar een nieuwere versie: test eerst of hij start (`openscad --version`) en pas dan de pin aan.

De "stable" 2021.01 is te oud: geen Manifold-backend, geen `--summary`, slechte BOSL2-ondersteuning.

**Zonder GPU** ✅
Op een cloud-pc of via RDP heeft OpenSCAD geen OpenGL ("Framebuffer Objects not supported"). `scad.mjs preview` vangt dat af: het exporteert een STL en rendert de zeven aanzichten met `render-stl.mjs` (pure Node, geen dependencies). De software-renders hebben dezelfde camerahoeken als OpenSCAD.

**BOSL2** ✅
`node scripts/scad.mjs setup` clonet https://github.com/BelfrySCAD/BOSL2 naar `./lib/BOSL2` en zet hem vast op commit `5bde1b6` (BOSL2 is officieel nog beta; vastpinnen voorkomt dat een update oude ontwerpen breekt). Overschrijven kan met env `BOSL2_COMMIT`.

**Bambuddy-MCP koppelen, met je eigen account** ✅ (18-12-2026)
1. Log in op https://bambuddy.juict.nl met **JUICT** (Entra-SSO). Iedereen in de JUICT-tenant kan dat; je account wordt bij de eerste login aangemaakt.
2. Maak onder **Instellingen → API-sleutels** een sleutel aan op dat account. Een sleutel van het `admin`-account zet al je privéprints op het saldo van admin.
3. `claude mcp add --transport http --scope user bambuddy https://bambuddy.juict.nl/mcp --header "Authorization: Bearer <sleutel>"`. `bambuddy.mjs` leest de sleutel uit dezelfde config.
4. Controle: `get_my_cost_centers` toont een privékostenplaats met je eigen naam en "JUICT zakelijk".

## Printregels voor FDM (0,4 mm nozzle)

| Onderwerp | Regel | Bron |
|---|---|---|
| Wanddikte | minimaal 1,2 mm (3 perimeters); dragende delen 2–3 mm | 📄 andreahaku/openscad_claude_skill, Meshy printability-docs |
| Speling passing (per zijde) | start 0,20 mm; meet de echte waarde met het testplaatje | 📄 classmethod-praktijkverslag: gaten kwamen 0,2 mm te krap |
| Liggende gaten | hebben meer speling nodig dan staande; bovenkant van een liggend gat is een overhang. Overweeg een druppel-/teardrop-vorm (BOSL2 `teardrop()`) | 📄 classmethod, BOSL2 |
| Overhang | maximaal 45° zonder support; afschuinen (chamfer) aan de onderkant, afronden (rounding) aan de bovenkant | 📄 andreahaku |
| Eerste laag | onderkant 0,4–0,6 mm afschuinen tegen olifantenvoet | algemene FDM-praktijk |
| Booleans | snij-objecten 0,01 mm (`eps`) groter maken zodat er geen nul-dikte vlakken ontstaan | 📄 andreahaku |
| Schroefgaten | M3 doorgang 3,4 mm, M4 4,5 mm, M5 5,5 mm; zelftappend in plastic: kern ≈ 0,85 × nominaal. Insert-gaten volgens datasheet van de insert | 📄 ISO 273 (medium), vuistregel |
| Tekst | reliëf of gravure minimaal 0,6 mm diep/hoog, letterhoogte ≥ 4 mm | algemene FDM-praktijk |
| Sterkte | laaglijnen staan loodrecht op de printrichting en zijn het zwakst; oriënteer zo dat de belasting langs de lagen loopt | algemene FDM-praktijk |

Gemeten waarden voor onze H2D horen in de `CLAUDE.md` van de werkmap, niet hier.

## Bambu Lab H2D

- Bouwvolume 350 × 320 × 325 mm met één nozzle; met twee nozzles is het gedeelde gebied kleiner, de slicer laat zien wat past. 📄 Bambu Lab-specificaties, Bambuddy-wiki
- Dual nozzle + AMS: kleurdelen als **losse objecten** in de 3MF; de slicer wijst filament per object toe, niet per kleurwaarde. 📄 OpenSCAD-mailinglijst, OrcaSlicer 2.5-release
- Slicen gebeurt in Bambuddy met de OrcaSlicer-sidecar (2.5.3 op JU-AS-01), aangestuurd via de MCP-tool `slice_library_file` ✅
- Alles over slicen, wachtrij en printen staat in PRINTEN.md.
- Standaardpresets die werken (17-12-2026) ✅: printer `Bambu Lab H2D 0.4 nozzle`, process `0.20mm Standard @BBL H2D`, filament `Bambu PLA Basic @BBL H2D`, alle met `source: "standard"`. De volledige lijst geeft `list_unified_presets`, maar die uitvoer is groot (meer dan 1 MB); zoek erin op naam.
- Support via `process_overrides` (`enable_support`, `support_type`, `support_threshold_angle`) komt aantoonbaar in de G-code: `; FEATURE: Support`-regels en `; enable_support = 1` in de kop ✅

## BOSL2: welke module waarvoor

Wiki: https://github.com/BelfrySCAD/BOSL2/wiki, cheatsheet: https://github.com/BelfrySCAD/BOSL2/wiki/CheatSheet, attachments-tutorial: https://github.com/BelfrySCAD/BOSL2/wiki/Tutorial-Attachment-Overview

Alle namen hieronder zijn gecontroleerd in de BOSL2-broncode (commit 5bde1b6) ✅. `include <BOSL2/std.scad>` bevat vormen, attachments, distributors, masks, rounding en partitions. **Niet** in std en dus apart includen: `include <BOSL2/screws.scad>`, `threading.scad`, `hinges.scad`, `joiners.scad`, `walls.scad`.

| Toepassing | Modules |
|---|---|
| Basisvormen met afronding/afschuining | `cuboid(..., rounding=, chamfer=, edges=)`, `cyl(..., rounding1/2=, chamfer1/2=)`, `prismoid()` |
| Onderdelen op elkaar plaatsen | `attach()`, `position()`, `anchor=`, `orient=`, `diff()` met `tag("remove")` |
| Herhalen en verdelen | `xcopies()`, `grid_copies()`, `rot_copies()`, `distribute()` |
| Schroeven, moeren, draad | `screw_hole()`, `nut_trap_side()`, `threaded_rod()` (`screws.scad`, `threading.scad`) |
| Scharnieren en klikverbindingen | `knuckle_hinge()` (`hinges.scad`), `snap_pin()`, `rabbit_clip()`, `dovetail()` (`joiners.scad`) |
| Wanden en vakverdeling | `sparse_wall()`, `corrugated_wall()` (`walls.scad`), `partition()` |
| Afgeronde overgangen | `offset_sweep()`, `rounded_prism()` (`rounding.scad`), `edge_profile()` met `mask2d_roundover()` |
| Liggende gaten printbaar | `teardrop()`, `xcyl()`/`ycyl()` |

## OpenSCAD-CLI (gebruikt door scad.mjs) ✅

- `--backend=Manifold`: snelle, robuuste geometrie-engine (standaard in nightly)
- `--summary=all --summary-file -`: JSON met `geometry.bounding_box.size` en `geometry.simple` (true = manifold)
- `--hardwarnings`: waarschuwingen laten falen
- `--render --viewall --autocenter --projection=o --camera=0,0,0,rx,ry,rz,0 --imgsize=1000,800 --colorscheme=Tomorrow`: PNG-aanzicht
- `-D naam=waarde`: parameter overschrijven zonder het bestand te wijzigen
- 3MF-export: `-o bestand.3mf` ✅; kleurmodus `-O export-3mf/color-mode=model` 📄 (gezien in de OpenSCAD-broncode, nog niet getest met de AMS)

## Meerkleurig 📄 (nog niet getest op de H2D)

Maak elk kleurdeel een apart top-level object en exporteer ieder deel apart (`-D deel="basis"`, `-D deel="tekst"`) naar STL, of één 3MF met losse objecten. Bij het slicen krijgt elk deel een eigen regel in `filament_presets` en `filament_colours`, en bij `add_to_queue` een eigen getal in `ams_mapping` (zie SKILL.md, "Kleuren"). Hoe Bambuddy losse STL's tot één plaat combineert (`combine_files`) is nog niet getest. Of OpenSCAD met `--enable=lazy-union` losse objecten in één 3MF schrijft is nog niet bevestigd; zet het resultaat in LESSONS.md zodra het getest is.

## Bibliotheken

| Project | Waarvoor | Licentie | In skill |
|---|---|---|---|
| [BelfrySCAD/BOSL2](https://github.com/BelfrySCAD/BOSL2) | basisbibliotheek | BSD-2-Clause | via `setup` |
| [mrWheel/YAPP_Box](https://github.com/mrWheel/YAPP_Box) | parametrische behuizingen (PCB, connectoren) | MIT | linken, zelf clonen in `lib/` |
| [kennetek/gridfinity-rebuilt-openscad](https://github.com/kennetek/gridfinity-rebuilt-openscad) | Gridfinity-bakken en -basisplaten | MIT | linken |
| [jazwa/rackstack](https://github.com/jazwa/rackstack) | mini-racks en rackmounts (`rack-mount/dimensionHelper.scad`) | MIT | linken |
| [kellerlabs/homeracker](https://github.com/kellerlabs/homeracker) | modulair rack-systeem | MIT | linken |
| [nophead/NopSCADlib](https://github.com/nophead/NopSCADlib) | vaste onderdelen (schroeven, PCB's, connectoren) | GPL-3.0 | alleen linken |
| [ostat/gridfinity_extended_openscad](https://github.com/ostat/gridfinity_extended_openscad) | uitgebreide Gridfinity | GPL-3.0 | alleen linken |

GPL-bibliotheken niet in deze repo opnemen: dan wordt de skill zelf GPL.

## Waarom deze aanpak

Onderzoek 15-12-2026 (GitHub API, Hacker News, artikelen; Reddit en YouTube niet doorzocht):

- **Claude + OpenSCAD/BOSL2 met render-lus** is de meest genoemde en best beoordeelde route voor functionele onderdelen. 📄 HN 49984349, dev.classmethod.jp praktijkverslag met Claude Code + Bambu
- **FreeCAD + freecad-mcp** (3,7k sterren) werkt, maar heeft Windows-problemen (Smart App Control blokkeerde hem, RPC-hangs). 📄 neka-nat/freecad-mcp issues #172, #178
- **Blender-MCP** is populair maar mesh-gebaseerd en niet maatvast. 📄 develop3d, HN
- **Tekst-naar-3D (Meshy, Tripo)**: alleen decoratief, niet maatvast, soms niet manifold. 📄 3DPrintingIndustry, All3DP
- **build123d/CadQuery** zijn een goede volgende stap als fillets of complexe vormen in OpenSCAD te omslachtig worden.

Aanpak van de render-lus en de regel "nooit opleveren zonder zelf te kijken" komen van [mitsuhiko/agent-stuff `skills/openscad`](https://github.com/mitsuhiko/agent-stuff) (Apache-2.0). Printregels deels van [andreahaku/openscad_claude_skill](https://github.com/andreahaku/openscad_claude_skill) (alleen gelinkt, geen licentiebestand).
