# The pieces that Technicals are mended with (the owner, 1 and 2 January 2027: "a technical that's clearly been made out of two different trucks with bits welded together", "things like the 4x4 still welded together pieces"): none comes out of one
# factory. Each has one of four fronts (a): its own, its own with the bonnet of another car, or that of one of two other cars, which meets its bed in a straight cut across the middle under a thick seam of weld; one of three doors from elsewhere
# (b); one of two wheels that do not match (c); and one of three sheets of steel over a hole (d). One in 25 has a carpet over its bonnet (e), and one in 25 a cage with a hen on the bed (f).
# What tells a Technical stays: the roof and the rails in the army's colour, the bed with its gun, the size.
from vehicles import technical as cars
from vehicles.technical import *
from vehicles.welded_parts import *
from vehicles import gla_ideas as idea

WHITE, SOOTY = rgb(208, 216, 218), rgb(120, 116, 106)          # a cold white, or the light of the desert makes sand of it
TURQ, BRICK, MUSTARD = rgb(108, 153, 147), rgb(148, 90, 75), rgb(198, 158, 66)          # washed out, each far from the next and none as strong as an army's
def old(base, much=.45, seed=61): return rusted(aged(base, base * 1.14, base * .82, much, seed, rust=RUSTY), 2.4, seed, .8)
def banded(up, down, at): return lambda c: (up(c), c.lay(step(.3, .6, 1 - np.abs(c.N[:, 2])) * step(at + .05, at - .05, c.z), down), c.lay(step(.3, .6, 1 - np.abs(c.N[:, 2])) * band(at - .16, at + .16, c.z, .05) * .8, TIN * 1.3))

# ---------------------------------------------------------------- what all three bodies have to choose from
def sleeve(v, x0, x1, y0, y1, z0, z1, paint, floor=2.9):
    """What a front brings with it behind its cab: the sides of its body up to the cut at x0, over the walls of the bed, and its floor."""
    def skin(c): paint(c); heat(c, c.x - x0)
    v.hull([(x0, z1), (x1, z1), (x1, z0), (x0, z0)], (y0, y1), skin, both=True, w=.08)
    v.box((x0, x1), (-y0 - .02, y0 + .02), (floor, floor + .15), lambda c: (c.lay(c.all, SOOTY * .8), c.lay(step(.45, .62, cloud(c.P * V(1, .6, 1), .5, 33, 3)) * .7, RUSTY * .8), heat(c, c.x - x0)), w=.03)
def doors(v, x, z, y, hurt, paints):
    """Three to choose from: on the left, on the right, on the left. paints: seldom the one of a front or of its bed."""
    for i, (colour, side) in enumerate(zip(paints, (1, -1, 1))):
        with choice(v, f'b:{i + 1}'): door_(v, x, z, side * y, colour, hurt, 71 + i)
def odd_wheels(v, left='TIRE03', right='TIRE04'):
    """One of its back wheels is another car's: that of an old limousine, with a plain pale disc and a white ring on its tyre, or a rusty one without paint."""
    p = next(p for p in v.pieces if left in getattr(p, 'of', ())); kept = v.rubber[:]
    for part, here, there in ((left, 'c:1', 'c:2'), (right, 'c:2', 'c:1')):
        q = another(p); i = p.of.index(part); q.places, q.of, q.tags = [p.places.pop(i)], [p.of.pop(i)], (there,); v.pieces.append(q); at = {part: tuple(q.places[0][:3, 3])}; r = at[part][2]
        pale = lambda c, r=r: (lambda d, on: (c.lay(on * band(.66, .84, d, .03), WHITE, .9), c.lay(on * step(.6, .57, d), WHITE * .96), np.multiply(c.col, (1 - on * (.5 * np.exp(-((d - .59) / .035) ** 2) + .35 * np.exp(-((d - .3) / .05) ** 2)))[:, None], out=c.col)))(np.hypot(c.b, c.c) / r, c.a > 0)
        with choice(v, here): tyres(v, at, r, 1.35, rgb(150, 92, 58) * 1.1, holes=5, over=pale if here == 'c:1' else None)
    v.rubber = kept
def sheets(v, window, bed, hurt, paint):
    """Over the window of the left door, over the right wall of the bed in corrugated iron, or welded onto the left one. window: (x, z, y, lean); bed: (x, z, y, lean)."""
    with choice(v, 'd:1'): plate(v, onside(window[0], window[1], window[2], window[3], -3), (2.1, 1.05), paint, 8, rust=.25)
    with choice(v, 'd:2'): plate(v, onside(bed[0], bed[1], -bed[2], bed[3], 4), (2.5, 1.25), rgb(160, 156, 142), 9, ribs=.55, rust=.6)
    with choice(v, 'd:3'): patch(v, onside(bed[0] - .4, bed[1], bed[2], bed[3], -5), (1.9, 1.15), 10)


# ---------------------------------------------------------------- the fronts
def lorry(hurt, paint, x0=-.1, top=6.6, guards=rgb(122, 117, 102)):
    """The front of an old lorry, drawn to the measure of the van, whose cab goes from x0 to `top`, where its roof ends: an upright cab with two flat panes, a narrow bonnet that grows round at the top, round mudguards that stand apart from it, a tall grille, and a round lamp on each mudguard."""
    v = Vehicle(paint); v.on('CHASSIS'); face = top + 1.3
    dark = lambda c: c.lay(c.all, guards * (1 + .15 * (cloud(c.P, .4, 8, 2) - .5))[:, None])
    def cab(c): paint(c); glass(c, ('x+', 2.75, 2.35, 7.15, 9.0, [(.3, .4, .34)]), ('x+', -2.75, 2.35, 7.15, 9.0, 'smashed' if hurt else []), ('y+', (x0 + top) / 2 + .3, 2.2, 7.2, 8.95, 'smashed' if hurt else [(.3, .6, .3)]), ('y-', (x0 + top) / 2 + .3, 2.2, 7.2, 8.95, [])); c.lay(.45 * step(.5, .7, -c.N[:, 0]), rgb(40, 38, 34))
    v.hull([(x0, 6.6), (face, 6.6), (top, 9.33), (x0, 9.33)], [6.3, 6.25, 5.45, 5.45], cab)
    def side(c): paint(c); door(c, x0 + 1.1, top, 2.8, 6.5); shots(c, [(x0 + 2.5, 6.4, 5.4), (x0 + 3.7, 6.4, 4.7), (x0 + 5.1, 6.4, 5.6)] if hurt else [])
    v.hull([(x0, 6.75), (face, 6.75), (face, 2.2), (x0, 2.2)], (4.6, 6.4), side, both=True, w=.24)
    tilt = hinge((face, 0, 7.2), ('y', -9), ('z', -3)) if hurt else np.eye(4)
    def bonnet(c): paint(c); up = c.N[:, 2]; seam(c, step(.3, .6, up), c.y, .09, .5); c.lay(step(.5, .8, np.abs(c.N[:, 1])) * band(.3, .7, (c.x / .75) % 1, .08) * band(8.6, 11.6, c.x, .1) * band(5.1, 6.3, c.z, .1), DARK); shots(c, [(10.2, 1.2, 7.3), (11.5, -.8, 7.1)] if hurt else [])
    ring = lambda x, w, h: [(x, s * a * w, 3.9 + (h - 3.9) * b) for s, row in ((1, ((1, 0), (1, .62), (.84, .88), (.45, 1))), (-1, ((.45, 1), (.84, .88), (1, .62), (1, 0)))) for a, b in row]
    v.add(solid([ring(face - .2, 3.9, 7.65), ring(10.4, 3.45, 7.35), ring(12.7, 2.7, 7.0)], .1), bonnet, tilt)
    def grille(c): c.lay(c.all, rgb(176, 174, 166) * 1.2, .5); on = step(.5, .8, c.LN[:, 0]) * step(.1, .2, c.edge); c.lay(on, DARK * .7); c.lay(on * band(.3, .7, (c.b / .62) % 1, .12), rgb(186, 184, 176) * 1.2, .5); c.lies -= 1
    v.hull([(12.6, 3.3), (12.6, 6.85), (12.98, 6.6), (12.98, 3.3)], [2.5, 2.35, 2.25, 2.4], grille, w=.14)
    wing = [(7.2, 2.2), (7.2, 3.3), (7.9, 4.9), (9.0, 5.75), (10.4, 6.0), (11.8, 5.6), (12.75, 4.7), (13.0, 3.5), (12.95, 2.9), *[(10.36 + 2.55 * math.cos(a), max(2.2, 2.12 + 2.45 * math.sin(a))) for a in np.radians((14, 50, 90, 130, 166))]]
    def guard(c): dark(c); lips(c, 2.12, 10.36); shots(c, [(9.2, 5, 5.7)] if hurt else [])
    v.hull(wing, (3.0, 6.42), guard, both=True, w=.34)
    v.box((x0, x0 + .35), (-4.8, 4.8), (2.5, 6.75), paint, w=.05); v.box((face - .3, 12.6), (-4.2, 4.2), (3, 4.4), under(dark), fine=.5)
    for s in (1, -1): lamp(v, put((12.55, s * 4.55, 5.55)), (.86, .86), 'dead' if hurt and s < 0 else 'lit'); v.round([(-1.1, .25), (-.7, .7), (.05, .92)], put((12.3, s * 4.55, 5.55)), dark, 10, w=0)
    return v
def ahead(x): return lambda P: P[:, 0].min() > x
def whole(v, own, bonnet, colour):
    """Its own front, as it is or with the bonnet of another car. own, bonnet: whether corners are of these."""
    repaint(v, lambda P: own(P) and bonnet(P), colour, 'a:2', 'a:1'); of(v, own, 'a:1', 'a:2'); v.on('CHASSIS')


def pickup(hurt=False, v=None):
    """Instead of its own it may have the front of the cross-country car, white, with flat mudguards, round lamps and a wheel on the bonnet, or that of an old lorry, turquoise once."""
    v = v or make(hurt); stays = lambda P: P[:, 0].min() > 13.85 or P[:, 2].max() < 2.75; own = lambda P: P[:, 0].min() > -1.6 and not stays(P); x, k = -3.9, .8 if hurt else 1
    whole(v, own, lambda P: P[:, 0].min() > 5.2 and P[:, 2].min() > 5.3 and np.ptp(P[:, 0]) > 5, TURQ)
    with choice(v, 'a:3'): graft(v, cars.jeep(hurt, (old(WHITE * k, .5),) * 2), Fit([(-1.8, -1.45), (3.5, 4.15), (4.3, 5.4), (5.46, 7.1), (11.1, 12.68), (11.5, 13.7)], 1.02, .905), lambda P: P[:, 0].min() > -1.95 and P[:, 0].max() < 11.9 and P[:, 2].max() < 10.52); sleeve(v, x, -1.3, 5.3, 6.08, 2.25, 6.42, old(WHITE * k, .5))
    with choice(v, 'a:4'): turq = old(TURQ * (k + .18), .16, 31); graft(v, lorry(hurt, turq, -1.97, 4.12, rgb(172, 166, 145)), Fit([(-1.97, -1.45), (10.36, 9.89), (13, 12.95)], .93, 1.005), ALL); sleeve(v, x, -1.3, 5.3, 6.08, 2.25, 6.42, turq)
    with choice(v, 'a:3', 'a:4'):
        bead(v, [(x, 5.86, 2.2), (x, 5.88, 6.42), (x, 5.22, 6.44), (x, 5.2, 3.05), (x, -5.2, 3.05), (x, -5.22, 6.44), (x, -5.88, 6.42), (x, -5.86, 2.2)], .4); scorch(v, x - 1.7, x, x, (5.3, 6.02), (2.25, 6.36), None)
    doors(v, (-1, 4.55), (2.7, 6.75), 5.98, hurt, (BRICK, WHITE, MUSTARD)); sheets(v, (1.5, 7.9, 5.42, 14), (-9.4, 5.2, 5.97, 0), hurt, TURQ); odd_wheels(v); carpet(v, (6.0, 13.0), (-4.5, 4.5)); hen(v, (-2.6, 3.5, 3)); belly(v, (-14.3, 13.5), 5.75, (2.35, 4.25), ((9.89, 1.91), (-7.39, 1.91))); idea.technical(v, hurt, 'pickup'); return v


def van(hurt=False, v=None):
    """Instead of its own it may have the front of the cross-country car in dirty white, or that of an old lorry in dull brick red."""
    v = v or cars.van(hurt); x, k = -.15, .86 if hurt else 1; cut(v, x, lambda P: P[:, 2].max() > 6.2 and P[:, 2].min() < 3)
    stays = lambda P: P[:, 2].max() < 2.75 or P[:, 0].min() > 12.97 or P[:, 0].min() < -5; own = lambda P: P[:, 0].min() > x - .1 and not stays(P)
    whole(v, own, lambda P: P[:, 0].min() > 8.1 and P[:, 2].min() > 5.8 and np.ptp(P[:, 0]) > 4, BRICK * 1.1)
    with choice(v, 'a:4'): graft(v, lorry(hurt, old(BRICK * (k + .08), .16, 31), guards=rgb(168, 160, 138)), Fit([(-.1, -.1), (13, 13)]), ALL)
    with choice(v, 'a:3'): graft(v, cars.jeep(hurt, (old(WHITE * (.76 if hurt else 1), .5),) * 2), Fit([(-1.8, -.1), (3.5, 6.35), (4.3, 7.3), (5.46, 7.72), (8.28, 10.36), (11.1, 12.85), (11.5, 13)], 1.11, .886), lambda P: P[:, 0].min() > -1.95 and P[:, 0].max() < 11.9 and P[:, 2].max() < 10.52)
    with choice(v, 'a:3', 'a:4'):
        for s in (1, -1): bead(v, [(x, s * 6.45, 2.1), (x, s * 6.5, 6.8), (x, s * 6.05, 8.1), (x, s * 5.72, 8.9)], .4, 2)
        scorch(v, x - 1.7, x, x, (6.3, 6.5), (2.3, 6.85), None); scorch(v, x, x + 1.1, x, (6.3, 6.5), (2.3, 6.6), old(SOOTY, .2))
    doors(v, (1.1, 6.6), (2.75, 6.55), 6.47, hurt, (TURQ, MUSTARD, WHITE)); sheets(v, (3.9, 8.15, 5.9, 17), (-5.6, 7.95, 6.08, 20), hurt, MUSTARD); odd_wheels(v); carpet(v, (8.6, 12.5), (-4.8, 4.8)); hen(v, (-1.7, 3.6, 7.1)); belly(v, (-12.2, 12.7), 6.2, (2.35, 4.6), ((10.36, 2.12), (-7.58, 2.12))); idea.technical(v, hurt, 'van'); return v


def jeep(hurt=False, v=None):
    """Instead of its own it may have the front of the pick-up in dull brick red, with a long flat bonnet and square lamps, or that of an old lorry, turquoise once."""
    v = v or cars.jeep(hurt); x, k = -3.9, 1.5 if hurt else 1; brick, turq = banded(old(BRICK * k, .15, 71), rgb(186, 174, 146), 4.75), old(TURQ * (1.05 if hurt else 1.1), .2, 33)
    own = lambda P: P[:, 0].min() > -1.9 and P[:, 0].max() < 11.9 and P[:, 2].max() > 2.95
    whole(v, own, lambda P: P[:, 0].min() > 4 and 6.7 < P[:, 2].min() < 7.7 and np.abs(P[:, 1]).max() < 4.2 and np.ptp(P[:, 0]) > 5.5, WHITE * .85)
    with choice(v, 'a:3'): graft(v, make(hurt, (brick, brick)), Fit([(-1.5, -1.8), (3.9, 3.2), (5.6, 4.35), (7.45, 5.46), (12.33, 11.1), (13.75, 11.5)], .975, 1.11), lambda P: P[:, 0].min() > -1.6 and P[:, 0].max() < 13.99 and 2.75 < P[:, 2].max() < 9.47); sleeve(v, x, -1.75, 5.2, 5.95, 2.75, 7.15, brick, 3.5)
    with choice(v, 'a:4'): graft(v, lorry(hurt, turq, .67, 5.76), Fit([(.67, -1.8), (10.36, 8.28), (12.9, 10.92), (13, 11.3)], .905, 1.12), ALL); sleeve(v, x, -1.75, 5.2, 5.95, 2.75, 7.15, turq, 3.5)
    with choice(v, 'a:3', 'a:4'):
        bead(v, [(x, 5.66, 2.7), (x, 5.68, 7.0)], .4, 3); bead(v, [(x, 5.1, 7.1), (x, 5.1, 3.65), (x, -5.1, 3.65), (x, -5.1, 7.1)], .36, 4); bead(v, [(x, -5.66, 2.7), (x, -5.68, 7.0)], .4, 5); scorch(v, x - 1.7, x, x, (5.2, 5.88), (2.8, 7.12), None)
    doors(v, (-1.3, 3.7), (3.2, 7.5), 5.85, hurt, (MUSTARD, WHITE, BRICK)); sheets(v, (.5, 8.85, 5.28, 11), (-7.1, 5.9, 5.84, 0), hurt, TURQ); odd_wheels(v); carpet(v, (4.7, 10.9), (-3.6, 3.6)); hen(v, (-3.2, 3.6, 3.65)); belly(v, (-9.9, 11.2), 5.6, (2.85, 4.9), ((8.28, 2.21), (-6.95, 2.21))); idea.technical(v, hurt, 'jeep'); return v
