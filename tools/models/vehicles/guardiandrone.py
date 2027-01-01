# America's guardian drone: a small tank without a man in it, with broad guards over its tracks, a long thin gun between two rails, and on its left shoulder a housing with a round back and slats, out of which it looks.
from vehicles.drones_parts import *

REPLACES, DAMAGED = 'avguarddr', 'avguarddr_d'
BRONZE, OCHRE, UMBER, PLANK = rgb(145, 115, 78), rgb(174, 141, 98), rgb(95, 73, 48), rgb(214, 174, 112)

def sign(c, on, d, up, bright):
    """A mark of our own, stencilled white: a broad roof over a square that stands on its corner. d: how far to the side of its middle, up: how high above its foot."""
    roof, square = step(.05, -.05, np.abs(up - 1.2 + d * .62) - .29) * step(.06, .14, d) * step(1.6, 1.5, d), step(.05, -.05, d + np.abs(up - .2) - .42); c.lay(on * np.maximum(roof, square) * (.8 + .2 * step(.4, .55, cloud(c.P, 1.2, 31, 2))), WHITE * bright[:, None])
ROAD = [(x, 1.15) for x in (-3.9, -1.95, 0, 1.95, 3.9)]

def make(hurt=False):
    up, gun, flash = ('TURRETNORMAL', 'BARREL01', 'TURRETUPGRADEON') if hurt else ('TURRET', 'BARREL01', 'TURRETUP01')
    v = Drone(drone(BRONZE, OCHRE, UMBER, .45, .2), .1, ring=(-1, .8)); lean = None
    v.look.update(pitch=.6, side=.43, bright=.99)
    if hurt: v.burnt = [(-3.4, 2.4, 7.6, 3.3, .8), (1.2, 4.9, 10.6, 1.5, 0)]; lean = put((0, 0, -.1), turned(('x', -2.5), ('y', -1)))

    v.on('CHASSIS')
    def tub(c): v.coat(c); d = np.abs(c.y - .1); sign(c, step(.6, .8, np.abs(c.N[:, 0])), d / 1.2, (c.z - 1.9) / 1.2, np.where(c.N[:, 0] > 0, 1.9, 2.9)); hurt and torn(c, c.N[:, 0] > .6, c.y - 1.75, c.z - 2.95, .8, 1); seam(c, np.where(np.abs(c.N[:, 0]) > .6, np.maximum(d - 2.15, np.abs(c.z - 3.1) - 1.05), 9), wide=.08)
    v.hull([(-4.0, 1.6), (-4.4, 3.7), (-3.9, 4.5), (4.5, 4.5), (5.25, 4.05), (5.45, 1.6)], (-2.75, 2.95), tub, .12)
    wheels(v, [(x, 4.15, z) for x, z in ROAD], .98, 2.0, OCHRE * 1.5)
    v.track((), [(x, z, 1) for x, z in ROAD] + [(5.35, 2.65, .95), (-4.95, 2.1, .8)], (3.0, 5.15), thick=.3, pattern='bars')
    # Guards over the tracks, in the army's colour
    v.on('HOUSECOLOR01')
    def guard(c): c.lay(c.all, ARMY * 1.2, team=True); seam(c, np.where(c.N[:, 2] > .4, c.x - 1.2, 9), np.where(c.N[:, 2] > .4, c.x + 2.6, 9), wide=.07); rivet = [(x, y, 4.5) for x in (-4.7, -2.95, -2.25, .85, 1.55, 3.3) for y in (3.3, 4.9, -3.3, -4.9)]; [np.multiply(c.col, (1 - .55 * step(.2, .12, np.hypot(c.x - x, c.y - y)))[:, None], out=c.col) for x, y, _ in rivet]
    for s in (1, -1):
        lift = hinged((1.5, 2.9 * s, 4.1), ('y', 7), ('x', -3)) if hurt and s < 0 else None
        v.hull([(-6.75, 1.7), (-6.75, 2.2), (-5.5, 4.3), (3.8, 4.5), (4.3, 4.35), (4.3, 4.05), (-5.1, 3.8), (-6.4, 1.7)], (2.85 * s, 5.3 * s) if s > 0 else (-5.3, -2.85), guard, .09, at=lift)

    # The turret: a plate that turns, a block in the middle, and a box of lights at its left
    v.on(up, turns=True, lean=lean)
    v.round([(4.3, 2.3), (5.1, 2.3), (5.1, 0)], put((-1, .8, 0), UP), DARK, 14, 0)
    v.stack([(2.4, -1.6), (2.4, 3.0), (1.2, 4.5), (-2.4, 4.5), (-3.6, 3.4), (-3.6, -2.8), (1.6, -2.8)], [(4.95, .25), (5.15, 0), (5.5, 0), (5.62, .14)], None, .08)
    def block(c): v.coat(c); side = np.abs(c.N[:, 1]) > .7; c.lay(side * step(.1, .02, np.abs(c.z - (7.3 - np.abs(c.x + 1.9) * .75)) - .24) * step(1.4, 1.3, np.abs(c.x + 1.9)), OCHRE * 2.1); seam(c, np.where(c.N[:, 2] > .8, np.abs(c.y - .7) - .75, 9), np.where(c.N[:, 2] > .8, c.x + 1.2, 9), wide=.07)
    v.hull([(-4.2, 5.5), (-4.4, 7.2), (-3.5, 9.3), (-.7, 9.3), (.6, 8.9), (1.6, 7), (1.6, 5.5)], (-1.05, 2.45), block, .13)
    # At its right a tall box goes up out of that plate: a broad foot, sloped walls, and behind it leans against the block
    def tower(c): v.coat(c); c.lay(.8 * (c.N[:, 1] < -.3) * step(.1, .0, np.abs(c.z - 7.45 + np.abs(c.x + .45) * .9) - .2) * step(1.45, 1.35, np.abs(c.x + .45)), OCHRE * 1.7); hurt and torn(c, c.N[:, 0] > .6, c.y + 1.85, c.z - 9.2, .55, 3); seam(c, np.where(np.abs(c.LN[:, 2]) < .9, c.z - 8.05, 9), wide=.07)
    r = lambda z, a, b, y: [(a, y, z), (b, y, z), (b, -.9, z), (a, -.9, z)]; v.add(solid([r(5.3, -3.6, 2.5, -3.25), r(5.9, -3.6, 2.5, -3.25), r(8.0, -2.0, 1.2, -2.75), r(10.3, -1.8, 1.0, -2.75), r(10.75, -1.5, .7, -2.5)], .13), tower)
    v.hull([(-4.3, 6.9), (-4.3, 8.1), (-2.2, 10.1), (-1.5, 10.1), (-1.5, 6.9)], (-2.1, -.9), None, .12)
    # That housing: flat within and round without, with slats that run round its back, and ahead a dark lens with one point of light over two small ones
    half = [(2.7, 6.1), (2.7, 11.1)] + [(3.75 + 1.55 * math.sin(math.radians(t)), 9.55 + 1.6 * math.cos(math.radians(t))) for t in (0, 22, 44, 66, 90)] + [(5.3, 7.6), (5.0, 6.6), (4.5, 6.1)]
    def housing(c):
        v.coat(c); y, z, front = c.b - 4, c.c, c.LN[:, 0] > .8; ends, out = np.abs(c.LN[:, 0]) > .8, (c.LN[:, 1] > -.2) & (np.abs(c.LN[:, 0]) < .3)
        way = np.where(z > 9.55, np.arctan2(c.b - 3.75, z - 9.55) * 1.6, 2.5 + 9.55 - z); field = step(.06, -.04, np.maximum(np.abs(c.a + .95) - .92, np.abs(way - 2.45) - 2.2)) * out; slat = (way - .25) / .88 % 1
        c.lay(field, DARK * .5); c.lay(field * band(.2, .88, slat, .07) * step(.04, .14, .92 - np.abs(c.a + .95)), OCHRE * 1.05); c.lies -= field
        seam(c, np.where(ends, np.maximum(np.abs(y) - .98, np.abs(z - 8.5) - 2.05), 9), wide=.07); [c.lay(ends * band(q, q + .2, z, .03) * (np.abs(y) < .68), DARK) for q in (6.75, 7.15, 7.55)]
        for a, b, r in ((.1, 9.55, .42), (-.4, 8.45, .25), (.45, 8.45, .25)):
            q = np.hypot(y - a, z - b) / r; c.lay(ends * step(1.55, 1.42, q), OCHRE * .6); c.lay(ends * step(1.06, .94, q), rgb(16, 18, 19)); c.rough = np.where(ends & (q < 1), .95 if hurt else .35, c.rough)
        hurt and torn(c, front, y - .4, z - 7.5, .72)
        if not hurt: c.lay(front * step(.17, .09, np.hypot(y, z - 9.67)), EYE)
    v.add(drum(half, (-2.35, .4)), housing, hinged((0, 2.9, 6), ('y', -9), ('x', 1.5)) if hurt else None)
    v.hull([(-1, 5.5), (-1, 6.3), (1, 6.3), (1.2, 5.5)], (2.4, 4.8), UMBER, .08)

    # The gun: a round motor behind, a jacket with rings, and a thin dark barrel that runs on between the rails to where the flash stands
    v.on(gun, turns=True, lean=lean)
    def steel(c): c.lay(c.all, GREY * .62); c.lay(step(4.5, 4.65, c.a), GREY * .76); c.lay(sum(band(x, x + .28, c.a, .03) for x in (-4.9, -4.3, 2.4, 3.1, 3.8, 5.6, 6.6, 7.6)), GUN); c.lay(step(8.05, 8.2, c.a), GUN); c.lies -= 1
    at = put((0, .68, 7.55)); v.round([(-6, 0), (-6, .7), (-5.7, 1.05), (-4.0, 1.05), (-3.8, .8), (1.2, .8), (1.3, .95), (4.4, .9), (4.6, .68), (8.1, .64), (8.5, .36), (8.6, .3)], at, steel, 11, 0)
    v.gun((8.4, .68, 7.55), (11.4, .68, 7.55), [(0, .29), (.76, .28), (.78, .38), (1, .38)], GUN * 1.15, .55, 8)

    # Two rails that run out to points, and the yoke that holds them
    v.on(flash, turns=True, lean=lean)
    def rail(c): v.coat(c); c.lay(c.all * .8, UMBER * .85); c.lay(band(5.2, 12.4, c.x, .2) * step(.13, .07, np.abs(c.z - 7.3)) * (np.abs(c.N[:, 1]) > .6), EYE if not hurt else DARK)
    for s in (1, -1):
        y = .68 + 1.12 * s; bend = hinged((5, y, 7.3), ('z', 5 * s), ('y', 6)) if hurt and s > 0 else None
        v.add(solid([[(x, y + k * s * .5, z) for x, z in ((.8, 6.6), (12.6, 6.75), (13.8, 7.2), (12.2, 7.75), (4.5, 7.95), (.8, 7.9))] for k in (-.55, .55)], .09), rail, bend)
    v.add(solid([[(x, y, z) for x, z in ((4.1, 6.5), (4.9, 6.5), (4.9, 8.55), (4.1, 8.75))] for y in (-1.0, 2.36)], .1), lambda c: c.lay(c.all, PLANK))
    for s in (1, -1): v.add(solid([[(4.5 - k + x, .68 + s * y, z) for x, z in ((0, 7.9), (.75, 7.9), (.75, 8.35), (0, 8.35))] for y, k in ((1.6, 0), (2.5, .8))], .05), PLANK)          # its ends, bent back
    return v
