# Lessons learned 3d-ontwerpen

| Datum | Wat ging mis of viel op | Wat werkt | Waarom |
|---|---|---|---|
| 2026-12-15 | Portable OpenSCAD in `%LOCALAPPDATA%\Programs` gaf "Toegang geweigerd", ook bij lezen; `winget install OpenSCAD.OpenSCAD.Nightly` bleef zonder uitvoer hangen | Docker Desktop + `openscad/openscad:dev` | Beveiligingsbeleid op beheerde JUICT-werkplekken blokkeert onbekende programma's in het gebruikersprofiel. Niet omzeilen. |
| 2026-12-15 | Docker-run faalde met `exec /usr/local/bin/openscad: no such file or directory` | Bibliotheek koppelen op `/scadlib`, niet op `/lib` | Een mount op `/lib` overschrijft de systeembibliotheken van de container. |
| 2026-12-15 | `winget` heeft alleen OpenSCAD 2021.01 als stable | Nightly of 2026.11-RC gebruiken | 2021.01 heeft geen Manifold-backend en geen kleur-3MF. |
| 2026-12-15 | BOSL2 `screw_hole()`, `knuckle_hinge()`, `snap_pin()` "unknown module" | `include <BOSL2/screws.scad>`, `hinges.scad`, `joiners.scad` naast `std.scad` | `std.scad` neemt die bestanden niet mee. |
| 2026-12-15 | Docker op Windows vanuit Git Bash: pad `/work` werd omgezet naar `C:/Program Files/Git/work` | `MSYS_NO_PATHCONV=1` (scad.mjs zet dit zelf) | MSYS-padconversie in Git Bash. |
