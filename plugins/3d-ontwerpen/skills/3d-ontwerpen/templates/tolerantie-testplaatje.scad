// Tolerantie-testplaatje voor de Bambu Lab H2D (JUICT-skill 3d-ontwerpen)
// Print plaatje + pennen in één keer, PLA, 0,4 mm nozzle, standaardprofiel 0,20 mm.
// Steek elke pen in elk gat. Noteer per rij welke speling (per zijde) nog net soepel past:
//   - staand gat (verticaal geprint)  -> waarde voor 'clearance' in CLAUDE.md
//   - liggend gat (horizontaal door de wand) -> waarde voor 'clearance_horizontaal'
// De gegraveerde getallen zijn de speling PER ZIJDE in honderdsten mm (10 = 0,10 mm).

include <BOSL2/std.scad>

/* [Maten] */
pen_d        = 10;                      // Nominale pendiameter in mm
speling      = [0.10, 0.15, 0.20, 0.25, 0.30, 0.40]; // Speling per zijde in mm
plaat_dikte  = 6;                       // [4:1:10] Dikte plaatje in mm
rand         = 4;                       // [3:1:8] Rand rondom de gaten in mm
pen_lengte   = 14;                      // [10:1:20] Lengte pennen in mm
tekst_diepte = 0.6;                     // Graveerdiepte in mm

/* [Verborgen] */
$fn  = 96;
eps  = 0.01;
n    = len(speling);
pitch = pen_d + 2 * max(speling) + 4;
plaat_x = n * pitch + 2 * rand - 4;
plaat_y = pen_d + 14;
blok_h  = pen_d + 2 * max(speling) + 2 * 2.4;   // liggende gaten: 2,4 mm wand boven/onder

assert(min(speling) >= 0, "speling moet >= 0 zijn");
assert(plaat_dikte >= 3, "plaatje te dun");

function label(s) = str(round(s * 100));

// Plaatje met staande gaten
module staand() {
    diff()
    cuboid([plaat_x, plaat_y, plaat_dikte], rounding=1.5, edges="Z", anchor=BOTTOM) {
        for (i = [0:n-1])
            tag("remove")
            translate([-plaat_x/2 + rand + pitch/2 - 2 + i * pitch, 2, 0])
                cyl(d=pen_d + 2 * speling[i], h=plaat_dikte + 2*eps, chamfer2=-0.4);
        for (i = [0:n-1])
            tag("remove")
            translate([-plaat_x/2 + rand + pitch/2 - 2 + i * pitch, -plaat_y/2 + 3, plaat_dikte/2 - tekst_diepte])
                linear_extrude(tekst_diepte + eps)
                    text(label(speling[i]), size=3.5, halign="center", valign="center",
                         font="Liberation Sans:style=Bold");
    }
}

// Blok met liggende gaten (gaten lopen in Y-richting, horizontaal geprint)
module liggend() {
    diff()
    cuboid([plaat_x, 12, blok_h], rounding=1.5, edges="Z", anchor=BOTTOM) {
        for (i = [0:n-1])
            tag("remove")
            translate([-plaat_x/2 + rand + pitch/2 - 2 + i * pitch, 0, 0])
                ycyl(d=pen_d + 2 * speling[i], h=12 + 2*eps);
    }
}

// Losse pennen met afgeschuinde onderkant (tegen olifantenvoet) en grip-ring bovenaan
module pen() {
    cyl(d=pen_d, h=pen_lengte, chamfer1=0.5, chamfer2=0.8, anchor=BOTTOM);
}

staand();
back(plaat_y/2 + 10) liggend();
fwd(plaat_y/2 + 10)
    xcopies(spacing=pen_d + 4, n=2) pen();
