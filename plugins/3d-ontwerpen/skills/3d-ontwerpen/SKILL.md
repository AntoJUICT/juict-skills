---
name: 3d-ontwerpen
description: Functionele 3D-printonderdelen ontwerpen met OpenSCAD en BOSL2 voor de Bambu Lab H2D van JUICT, met een verplichte render-lus (zeven aanzichten zelf bekijken), printbaarheidscheck en export naar 3MF of STL voor Bambuddy. Gebruik deze skill zodra iemand een beugel, houder, behuizing, adapter, kabelgoot, naambordje, rackmount, Gridfinity-bak of ander printbaar onderdeel wil laten ontwerpen of aanpassen, een .scad-bestand wil maken of wijzigen, of vraagt hoe je iets op de 3D-printer krijgt.
---

# 3D-ontwerpen (OpenSCAD + BOSL2 → Bambuddy → H2D)

Met deze skill ontwerpt Claude functionele printonderdelen als parametrische OpenSCAD-code met de bibliotheek BOSL2. Claude rendert het ontwerp vanuit zeven hoeken, bekijkt die afbeeldingen zelf, controleert maten en printbaarheid en levert een 3MF of STL op. Een medewerker zet dat bestand in Bambuddy (`https://bambuddy.juict.nl`), laat het daar slicen en start de print zelf.

Waarom OpenSCAD en niet FreeCAD-MCP, Blender of tekst-naar-3D: zie REFERENCE.md, sectie "Waarom deze aanpak". Kort: het is de meest gebruikte en best beoordeelde route voor maatvaste onderdelen met een LLM, er hoeft geen koppeling te draaien die kan breken, en ontwerpen zijn gewone tekstbestanden die je kunt versiebeheren.

## Harde regels

1. **Nooit opleveren zonder renders te hebben bekeken.** Na elke wijziging: `check`, dan `preview`, en open daarna alle zeven PNG's met de Read-tool. Beschrijf kort wat je ziet. Klopt iets niet, pas de code aan en herhaal.
2. **Claude start nooit een print.** Ook niet via een API of MCP. Claude levert een bestand op; een mens zet het in de wachtrij en start het in Bambuddy.
3. **Parameters bovenaan**, met eenheid en bereik in Customizer-commentaar (`// [min:stap:max] uitleg`), en een `/* [Verborgen] */`-blok daarna. Geen magische getallen verderop in de code.
4. **Maten in millimeters**, onderdeel ligt plat op het bed (z = 0, BOSL2 `anchor=BOTTOM`), past in de H2D (350 × 320 × 325 mm).
5. **Gebruik de toleranties uit de CLAUDE.md van de werkmap.** Staat daar nog "niet gekalibreerd", gebruik dan 0,20 mm speling per zijde en zeg erbij dat de waarde nog gemeten moet worden met `templates/tolerantie-testplaatje.scad`.
6. **Vraag door bij ontbrekende maten** van het object waar het onderdeel omheen of aan moet (schroefmaat, plaatdikte, diameter). Gok geen maten van bestaande apparatuur; vraag om een meting met een schuifmaat of een datasheet.

## Werkmap

Werk in een vaste map, bijvoorbeeld `C:\Users\<naam>\3d-ontwerpen` of een gedeelde repo:

```
3d-ontwerpen/
  CLAUDE.md          vaste printregels en gemeten toleranties (kopie van templates/werkmap-CLAUDE.md)
  lib/BOSL2/         via `node <skill>/scripts/scad.mjs setup`
  onderdelen/        één .scad per onderdeel, kebab-case naam
  renders/<naam>/    zeven PNG's per onderdeel (wordt gemaakt door preview)
  export/            3MF/STL die naar Bambuddy gaan
```

Draai `scad.mjs` altijd vanuit de werkmap: de paden zijn relatief.

## Werkwijze

1. **Uitvragen**: waarvoor dient het, waar komt het aan of omheen, welke maten zijn gemeten, welk materiaal (PLA standaard, PETG bij warmte of buiten), moet het passen op iets anders. Eén vraag tegelijk.
2. **Opzet benoemen** in twee of drie zinnen: welke vormen, hoe het vastzit, printoriëntatie. Bij twijfel eerst akkoord vragen.
3. **Code schrijven** in `onderdelen/<naam>.scad`: `include <BOSL2/std.scad>`, parameters bovenaan, `assert()` op parameters die het ontwerp kunnen breken, opbouw in modules.
4. **Controleren**: `node <skill>/scripts/scad.mjs check onderdelen/<naam>.scad`. Moet "Check OK" geven: geen waarschuwingen, manifold, past in de H2D, ligt op z = 0.
5. **Renderen en zelf bekijken**: `node <skill>/scripts/scad.mjs preview onderdelen/<naam>.scad` en alle zeven PNG's openen. Let op zwevende delen, verkeerde booleans, overhangs boven 45°, te dunne wanden, gaten op de verkeerde plek.
6. **Exporteren**: `node <skill>/scripts/scad.mjs export onderdelen/<naam>.scad export/<naam>.3mf`. Kleurdelen als losse objecten: zie REFERENCE.md, "Meerkleurig".
7. **Overdragen** aan de gebruiker met: pad van de 3MF, afmetingen, aanbevolen oriëntatie, materiaal, supports ja/nee, en deze stappen in Bambuddy:
   - `https://bambuddy.juict.nl` → **File Manager** → bestand uploaden
   - **Slice** (H2D-profiel, juiste filament) → er komt een `.gcode.3mf` bij
   - **Add to queue** → in de wachtrij controleren en zelf op **Start** drukken

## Commando's

```bash
node <skill>/scripts/scad.mjs setup                                   # BOSL2 in ./lib (vastgepind)
node <skill>/scripts/scad.mjs check   onderdelen/x.scad [-D k=v]      # syntax, maten, manifold, bouwvolume
node <skill>/scripts/scad.mjs preview onderdelen/x.scad [map] [-D k=v] # 7 aanzichten als PNG
node <skill>/scripts/scad.mjs export  onderdelen/x.scad export/x.3mf [-D k=v]
node <skill>/scripts/scad.mjs params  onderdelen/x.scad               # parameters tonen
```

`<skill>` is de map van deze skill. Het script zoekt OpenSCAD via env `OPENSCAD`, PATH en `C:\Program Files\OpenSCAD (Nightly)`. Zonder GPU (cloud-pc, RDP) rendert `preview` automatisch in software via `render-stl.mjs`. Installatie: REFERENCE.md.

## Bestanden

- `REFERENCE.md`: installatie, printregels voor FDM, BOSL2-modules per toepassing, OpenSCAD-CLI, meerkleurig, bibliotheken met licentie, en de onderbouwing van de aanpak.
- `LESSONS.md`: valkuilen met datum.
- `templates/werkmap-CLAUDE.md`: startpunt voor de CLAUDE.md van je werkmap.
- `templates/tolerantie-testplaatje.scad`: eerst printen op een nieuwe printer of na een nozzlewissel.
- `scripts/scad.mjs`: de CLI. `scripts/render-stl.mjs`: software-renderer zonder GPU. `scripts/scad.test.mjs`: tests, draai met `node --test "plugins/3d-ontwerpen/skills/3d-ontwerpen/scripts/*.test.mjs"`.
