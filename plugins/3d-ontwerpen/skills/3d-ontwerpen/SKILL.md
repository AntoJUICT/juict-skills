---
name: 3d-ontwerpen
description: Functionele 3D-printonderdelen ontwerpen met OpenSCAD en BOSL2 en ze via de Bambuddy-MCP printen op de Bambu Lab H2D van JUICT, met een verplichte render-lus (zeven aanzichten zelf bekijken), printbaarheidscheck, slicen met support, kleurkeuze uit de AMS en een G-code-controle. Gebruik deze skill zodra iemand een beugel, houder, behuizing, adapter, kabelgoot, naambordje, rackmount, Gridfinity-bak of ander printbaar onderdeel wil laten ontwerpen of aanpassen, een .scad-bestand wil maken of wijzigen, of een bestaand bestand wil laten slicen of printen, of vraagt hoe je iets op de 3D-printer krijgt.
---

# 3D-ontwerpen (OpenSCAD + BOSL2 → Bambuddy-MCP → H2D)

Met deze skill ontwerpt Claude functionele printonderdelen als parametrische OpenSCAD-code met de bibliotheek BOSL2. Claude rendert het ontwerp vanuit zeven hoeken, bekijkt die afbeeldingen zelf, controleert maten en printbaarheid en exporteert een STL of 3MF. Daarna regelt Claude de rest zelf via de Bambuddy-MCP (`https://bambuddy.juict.nl/mcp`): uploaden, slicen met de juiste kleur en support, de G-code controleren en na akkoord van de gebruiker printen.

Waarom OpenSCAD en niet FreeCAD-MCP, Blender of tekst-naar-3D: zie REFERENCE.md, sectie "Waarom deze aanpak". Kort: het is de meest gebruikte en best beoordeelde route voor maatvaste onderdelen met een LLM, er hoeft geen koppeling te draaien die kan breken, en ontwerpen zijn gewone tekstbestanden die je kunt versiebeheren.

## Harde regels

1. **Nooit opleveren zonder renders te hebben bekeken.** Na elke wijziging: `check`, dan `preview`, en open daarna alle zeven PNG's met de Read-tool. Beschrijf kort wat je ziet. Klopt iets niet, pas de code aan en herhaal.
2. **Printen alleen na expliciet akkoord, per print.** Laat vóór het starten zien: bestand, kleur en AMS-slot, profiel en doel, printtijd, gram filament, support ja/nee, en of de print **zakelijk of privé** is (kies dat nooit zelf, vraag het). Laat de gebruiker bevestigen dat het plateau leeg is; `check_plate_empty` is daarvoor niet betrouwbaar genoeg (PRINTEN.md).
3. **Nooit printen zonder G-code-controle.** Na elke slice `bambuddy.mjs inspect <id>`: klopt het profiel, de kleur en het bedtype, en staat er `Support` in de features als het model overhangs boven 45° heeft (of juist niet als het zonder hoort te kunnen).
4. **Parameters bovenaan**, met eenheid en bereik in Customizer-commentaar (`// [min:stap:max] uitleg`), en een `/* [Verborgen] */`-blok daarna. Geen magische getallen verderop in de code.
5. **Maten in millimeters**, onderdeel ligt plat op het bed (z = 0, BOSL2 `anchor=BOTTOM`), past in de H2D (350 × 320 × 325 mm).
6. **Gebruik de toleranties uit de CLAUDE.md van de werkmap.** Staat daar nog "niet gekalibreerd", gebruik dan 0,20 mm speling per zijde en zeg erbij dat de waarde nog gemeten moet worden met `templates/tolerantie-testplaatje.scad`.
7. **Vraag door bij ontbrekende maten** van het object waar het onderdeel omheen of aan moet (schroefmaat, plaatdikte, diameter). Gok geen maten van bestaande apparatuur; vraag om een meting met een schuifmaat of een datasheet.

## Werkmap

Werk in een vaste map, bijvoorbeeld `C:\Users\<naam>\3d-ontwerpen` of een gedeelde repo:

```
3d-ontwerpen/
  CLAUDE.md          vaste printregels en gemeten toleranties (kopie van templates/werkmap-CLAUDE.md)
  lib/BOSL2/         via `node <skill>/scripts/scad.mjs setup`
  onderdelen/        één .scad per onderdeel, kebab-case naam
  renders/<naam>/    zeven PNG's per onderdeel (wordt gemaakt door preview)
  export/            STL/3MF die naar Bambuddy gaan
```

Draai `scad.mjs` altijd vanuit de werkmap: de paden zijn relatief.

## Werkwijze

1. **Uitvragen**: waarvoor dient het, waar komt het aan of omheen, welke maten zijn gemeten, welk materiaal (PLA standaard, PETG bij warmte of buiten), welke kleur, moet het passen op iets anders. Eén vraag tegelijk.
2. **Opzet benoemen** in twee of drie zinnen: welke vormen, hoe het vastzit, printoriëntatie. Bij twijfel eerst akkoord vragen.
3. **Code schrijven** in `onderdelen/<naam>.scad`: `include <BOSL2/std.scad>`, parameters bovenaan, `assert()` op parameters die het ontwerp kunnen breken, opbouw in modules.
4. **Controleren**: `node <skill>/scripts/scad.mjs check onderdelen/<naam>.scad`. Moet "Check OK" geven: geen waarschuwingen, manifold, past in de H2D, ligt op z = 0.
5. **Renderen en zelf bekijken**: `node <skill>/scripts/scad.mjs preview onderdelen/<naam>.scad` en alle zeven PNG's openen. Let op zwevende delen, verkeerde booleans, overhangs boven 45°, te dunne wanden, gaten op de verkeerde plek.
6. **Exporteren**: `node <skill>/scripts/scad.mjs export onderdelen/<naam>.scad export/<naam>.stl`. Meerkleurig: elk kleurdeel een eigen bestand, zie "Kleuren" hieronder.
7. **Printen via Bambuddy**: volg de sectie hieronder.

## Printen via de Bambuddy-MCP

De MCP heet `bambuddy`. Details, sleutelnamen en de onderbouwing staan in PRINTEN.md; lees die bij elke eerste print in een sessie.

1. **Preflight**:
   - `printer_overview`: status, HMS-fouten en wat er in de AMS zit. HMS `0x2000e` is een bekende firmware-melding en mag je negeren (PRINTEN.md, "HMS-codes"); andere HMS-fouten eerst bespreken.
   - `get_maintenance_summary`: onderhoud dat binnen de printduur vervalt, melden.
   - `get_ams_history` (ams 0): vochtigheid boven 40% bij een lange print of veel support: drogen voorstellen.
2. **Uploaden**: `node <skill>/scripts/bambuddy.mjs upload export/<naam>.stl`. Altijd STL, geen 3MF (PRINTEN.md, "Slicen"). De MCP heeft bewust geen upload; het script gebruikt de sleutel uit de MCP-config en geeft het library-id terug.
3. **Kleur en materiaal kiezen**: zie "Kleuren" hieronder.
4. **Profiel kiezen per doel** (test, sterk, maatvast, zichtwerk) uit de tabel in PRINTEN.md. Controleer elke sleutel in `process_overrides` eerst met `get_preset_values`, want onbekende sleutels worden stil genegeerd.
5. **Slicen** met `slice_library_file`:
   - `printer_preset` `{source:"standard", id:"Bambu Lab H2D 0.4 nozzle"}`, `process_preset` volgens het doel, `filament_presets` per kleur (bv. `Bambu PLA Basic @BBL H2D`), `filament_colours` met de hexkleur van de spoel.
   - `bed_type`: standaard `Textured PEI Plate`; vraag het als er misschien een andere plaat ligt.
   - Support bij overhangs boven 45°: `{"enable_support": 1, "support_type": "tree(auto)", "support_threshold_angle": 30}`.
   - `auto_orient` en `auto_arrange` uit: de oriëntatie is een ontwerpkeuze.
   - Poll `get_slice_job` tot `status: completed`. Controleer `used_embedded_settings: false`.
6. **Controleren**:
   - `node <skill>/scripts/bambuddy.mjs inspect <gcode-library-id>`: profiel, filament, kleur, bedtype en of er `Support` in de features zit.
   - `get_inventory_remain`: genoeg filament in het slot voor de grammen uit de slice plus 15%.
7. **In de wachtrij, nog niet starten**: `add_to_queue` met `cost_center_id` (zie "Kosten" hieronder), `manual_start: true`, `ams_mapping`, `require_previous_success: true`, `confirm_outcome: true`, `layer_inspect: true`, `label` (alle opties: PRINTEN.md). Kijk in het antwoord naar `waiting_reason` en `filament_short`, en met `get_queue_item` naar `color_substitutions` (zie "Kleuren").
8. **Akkoord en start**: laat de samenvatting uit harde regel 2 zien. Staat de printer op FINISH of FAILED met iets op het plateau, dan moet dat er eerst af; na bevestiging `clear_plate`. Daarna `start_queue_item` met het id van het wachtrij-item. Gaat het om een test, houd het model zo klein dat de print onder een kwartier blijft.
9. **Volgen en afsluiten**: controleer met `printer_overview` dat de status naar RUNNING gaat. Na afloop `get_print_log`: mislukt, vraag dan naar de oorzaak en zet die in LESSONS.md als het iets over ontwerp of instellingen zegt.

Bestaande bestanden uit de library (`list_files`) gaan door dezelfde stappen vanaf stap 3. Een `.gcode.3mf` die al voor de H2D gesliced is, kan direct naar stap 6; check dan wel extra goed of de spoel de nozzle uit het bestand kan bereiken (zie "Kleuren"), want herslicen gebeurt niet. Printen gaat altijd via `add_to_queue`; `print_library_file` en `reprint_archive` kennen geen kostenplaats en gebruik je niet.

## Kosten: zakelijk of privé

Bambuddy rekent elke print af op een kostenplaats (€15 per kg filament). Zakelijk betaalt JUICT. Privé komt op je eigen saldo, en bij elke volle €5 krijg je een mail van noreply@juict.nl om dat in de filamentpot te doen. Wie kiest, is eigen verantwoordelijkheid.

- Haal de keuzes op met `get_my_cost_centers`: de regel met `is_private: true` is privé, "JUICT zakelijk" is zakelijk. Vraag de gebruiker welke, en geef het `id` mee als `cost_center_id`.
- **Controleer het account**: de privékostenplaats heet naar de gebruiker die bij de API-sleutel hoort. Heet hij `admin`, of ontbreekt hij, dan print de sleutel niet op het eigen account en komen privékosten bij de verkeerde terecht. Stop dan en verwijs naar REFERENCE.md, "Bambuddy-MCP koppelen".
- Ontbreekt "JUICT zakelijk" in de lijst, dan is de gebruiker nog geen lid: vraag een Bambuddy-beheerder dat te regelen, of print privé.

## Kleuren

- **Kijk wat er geladen is**: `printer_overview` → `filament[]` met per spoel `ams`, `slot`, `type` en `color` (RRGGBBAA). Bied de gebruiker die kleuren aan, met een gewone kleurnaam erbij ("grijs, AMS 1 slot 3").
- **Gewenste kleur niet geladen**: zeg dat, en vraag of iemand de spoel laadt of dat een geladen kleur ook goed is. Laad of wissel zelf geen filament.
- **Slot naar `ams_mapping`**: één getal per filament in de slice, in dezelfde volgorde als `filament_presets`. Het getal is `ams × 4 + slot` (AMS 0 slot 2 → `2`, AMS 1 slot 0 → `4`). Voor de externe spoelen: `254` of `255`. Geef `ams_mapping` altijd zelf mee; leeg laten betekent dat Bambuddy kiest.
- **Kan de spoel de nozzle bereiken?** Op de H2D hangt elke bron aan één extruder. Leg vóór `add_to_queue` naast elkaar: `get_library_file_filament_requirements` (`nozzle_id` per filament) en `get_printer_status` (`ams_extruder_map` = welke AMS aan welke extruder, `extruder_slots` = welke externe spoel aan welke extruder, `vt_tray` = kleur van 254/255). Hangt de gewenste kleur aan de andere extruder, dan kan hij niet gebruikt worden: meld dat en laat de gebruiker kiezen (spoel in de AMS of aan de andere externe houder, of opnieuw slicen voor de andere nozzle).
- **Kleurvervanging controleren**: bij een kleur die de extruder niet kan bereiken, pakt Bambuddy zonder waarschuwing een spoel van hetzelfde type in een andere kleur. Dat staat alleen in `color_substitutions` van het wachtrij-item (`get_queue_item`). Is dat niet leeg, dan niet starten: eerst de gebruiker vragen. Staat de print al te lopen, meld het direct.
- **Materiaal moet kloppen**: kies het `filament_presets`-profiel dat past bij het `type` van de spoel (PLA Basic, PETG HF, ...). Kleur en type staan na het slicen in de inspect-uitvoer (`filament_colour`, `filament_settings_id`).
- **Meerkleurig**: elk kleurdeel als apart object (zie REFERENCE.md, "Meerkleurig"), dan per deel een `filament_presets`- en `filament_colours`-regel en een getal in `ams_mapping`. Bij twee nozzles kiest Bambuddy zelf de kant per filament; dwing het alleen af met `filament_map` als de gebruiker dat vraagt.

## Commando's

```bash
node <skill>/scripts/scad.mjs setup                                   # BOSL2 in ./lib (vastgepind)
node <skill>/scripts/scad.mjs check   onderdelen/x.scad [-D k=v]      # syntax, maten, manifold, bouwvolume
node <skill>/scripts/scad.mjs preview onderdelen/x.scad [map] [-D k=v] # 7 aanzichten als PNG
node <skill>/scripts/scad.mjs export  onderdelen/x.scad export/x.3mf [-D k=v]
node <skill>/scripts/scad.mjs params  onderdelen/x.scad               # parameters tonen
node <skill>/scripts/bambuddy.mjs upload  export/x.stl [folder_id]     # naar de Bambuddy-library
node <skill>/scripts/bambuddy.mjs inspect <library_file_id>          # G-code-features en profielen
```

`<skill>` is de map van deze skill. Het script zoekt OpenSCAD via env `OPENSCAD`, PATH en `C:\Program Files\OpenSCAD (Nightly)`. Zonder GPU (cloud-pc, RDP) rendert `preview` automatisch in software via `render-stl.mjs`. Installatie: REFERENCE.md.

## Bestanden

- `PRINTEN.md`: slicer-sleutels en profielen per doel, support, plaat en materiaal, H2D met twee nozzles, wachtrij-opties, preflight en HMS-codes.
- `REFERENCE.md`: installatie, printregels voor FDM, BOSL2-modules per toepassing, OpenSCAD-CLI, meerkleurig, bibliotheken met licentie, en de onderbouwing van de aanpak.
- `LESSONS.md`: valkuilen met datum.
- `templates/werkmap-CLAUDE.md`: startpunt voor de CLAUDE.md van je werkmap.
- `templates/tolerantie-testplaatje.scad`: eerst printen op een nieuwe printer of na een nozzlewissel.
- `scripts/scad.mjs`: de CLI. `scripts/render-stl.mjs`: software-renderer zonder GPU. `scripts/bambuddy.mjs`: upload en G-code-controle. `scripts/*.test.mjs`: tests, draai met `node --test "plugins/3d-ontwerpen/skills/3d-ontwerpen/scripts/*.test.mjs"`.
