# 3D-ontwerpen voor de JUICT H2D

Deze map bevat printontwerpen in OpenSCAD + BOSL2. Gebruik de skill `3d-ontwerpen` en volg de harde regels daarin: altijd `check` en `preview`, alle renders zelf bekijken, G-code controleren na het slicen, en alleen printen via de Bambuddy-MCP na akkoord van de gebruiker.

## Printer en materiaal

- Printer: Bambu Lab H2D (dual nozzle, AMS), 0,4 mm nozzles, beheerd via https://bambuddy.juict.nl
- Standaardmateriaal: PLA. PETG bij warmte (> 50 °C), buitengebruik of klemmende delen.
- Bouwvolume: 350 × 320 × 325 mm (één nozzle).
- Bambuddy-MCP: `https://bambuddy.juict.nl/mcp` (server `bambuddy` in Claude Code).
- Bedtype op de printer: Textured PEI Plate (aanpassen als er een andere plaat ligt).

## Gemeten toleranties

Status: **niet gekalibreerd**. Print `templates/tolerantie-testplaatje.scad` uit de skill en vul hieronder in.

| Waarde | Gemeten | Datum | Materiaal |
|---|---|---|---|
| clearance (staand gat, per zijde) | 0,20 (aanname) | | PLA |
| clearance_horizontaal (liggend gat, per zijde) | 0,25 (aanname) | | PLA |
| persvlak (strak, per zijde) | 0,05 (aanname) | | PLA |

## Vaste regels

- Wanddikte minimaal 1,2 mm, dragend 2–3 mm.
- Overhang maximaal 45°; onderkant afschuinen, bovenkant afronden.
- Onderkant 0,5 mm afschuinen tegen olifantenvoet.
- Bestandsnamen kebab-case, één onderdeel per .scad, export naar `export/<naam>.3mf`.
