# The GLA's palace, where their scholars sit and whose windows men shoot out of: a walled court, open in front between two pillars, a tall house with a great golden dome on a ring of the army's colour, two lower wings with a strip of it and striped awnings, joined to the house by arcades, two square towers in front, each with a small golden dome, and before the great door a pool of water.
# States: whole, damaged, ruin; `garrison_whole` and so on the same with men in it, `fort_..` fortified, `fort_garrison_..` both.
from buildings.palace_parts import *

GROUND, WHITE = .12, rgb(221, 204, 157)                                                     # the court; the plaster of a house that is better kept than others
HALL, LEFT, RIGHT = box(-31.5, 8.2, -10.1, 10.7), box(-21.9, 2.1, 23.9, 42.9), box(-21.9, 2.1, -42., -22.9)
TOWERS = {'a': box(20.2, 39.3, 34.2, 53.9), 'b': box(20.2, 39.3, -55.2, -35.5)}            # a: left in front, b: right in front
MID, TIPS = (-10.4, .2), {'a': (29.6, 44.), 'b': (29.6, -45.3)}                            # the middles of the domes
coping_ = tiles_of()
STRIPED = lambda y: threadbare((1.7, y), (0, 1), (1, 0), 12.7, 12.4, 3 if y > 0 else 8, ((3.4, .56, 1.5, 1.1, 8, rgb(186, 120, 70)), (9.6, .30, 1.1, 1.4, -12, rgb(140, 92, 62))) if y > 0 else ((8.8, .58, 1.6, 1.0, -7, rgb(150, 84, 52)), (4.2, .22, 1.2, 1.0, 14, rgb(206, 158, 104))))
coat = lambda edge, seed=4, sunk=LEVEL, **k: frieze(mud(WHITE, **{**dict(top=edge - 5, amount=.16, bare=.10, seed=seed), **k}), edge, sunk=sunk)

BAND = 12.4, 19.2, 3.6                                                                       # the mosaic round the pool: from so far before the house, so far to both sides, so wide
def court(b, H):
    """Large slabs with sand on them; before the house a terrace of red tiles with a brown border, and laid into it the band of small turquoise stones, from arcade to arcade, on which the pool stands."""
    def over(c):
        """What lies on all of it: snow blown over it in streaks, thick at the walls (in the desert sand does the same), ashes, by night the light of the lamps"""
        y = np.abs(c.y + .3); t = step(-2.6, -2.3, c.x) * step(25.8, 25.5, c.x) * step(34.6, 34.3, np.abs(c.y)); wind = .6 * cloud(np.c_[(c.x + c.y) * .07, (c.x - c.y) * .24, c.x * 0], 1., 12, 3) + .4 * cloud(c.P * V(1, 1, 0), .34, 13, 3); wall = np.minimum(np.minimum(c.x + 38.4, 51.6 - np.abs(c.y + .5)), 99); lay_snow(c, np.maximum(.95 * step(4.5, 1.5, wall + 8 * (wind - .5)), .14 + .80 * step(.47 + .05 * t, .57 + .05 * t, wind)))
        frosty(c, .28, free=.5 * step(3.5, .8, wall + 6 * (wind - .5)))
        if H['ashes']: ashes(c, H['ashes'])
        for x, v, r, k in ((9, 33, 12, .55), (9, -32, 12, .55), (18, 0, 13, .25), (-10, 17, 8, .4), (-10, -16.5, 8, .4)): pool(c, x, v, 1, r, k)
    def paint(c):
        c.lay(c.all, EARTH * (.96, .88, .80), .95); blotch(c, 1.07, .92, .06, 4); t = step(-2.6, -2.3, c.x) * step(25.8, 25.5, c.x) * step(34.6, 34.3, np.abs(c.y)); flags(c, (1 - t) * step(27, 23, c.x), 6.2, STONE * (.92, .86, .78), dark=.2); paved(c, step(25.4, 26.4, c.x), (6.4, 4.6), STONE * (1.02, .98, .90), left=.85)
        q = chances(6, np.floor(c.x / 3.1), np.floor(c.y / 3.1)); c.lay(.85 * t, rgb(138, 106, 84) * (.84 + .28 * q)[:, None]); c.col = c.col * (1 - .2 * t * np.exp(-(np.minimum(np.minimum(c.x % 3.1, 3.1 - c.x % 3.1), np.minimum(c.y % 3.1, 3.1 - c.y % 3.1)) / .16) ** 2))[:, None]
        e = np.minimum(25.8 - c.x, 34.6 - np.abs(c.y)); side = 34.6 - np.abs(c.y) < 25.8 - c.x; m = t * band(.3, 2.9, e, .05); u = np.where(side, c.x, c.y); c.lay(.92 * m, rgb(70, 46, 38)); f = (np.abs((u / 2.6) % 1 - .5) + np.abs(((e - .3) / 2.6) % 1 - .5)) * 2; c.lay(.7 * m * step(.66, .54, f) * step(.2, .3, f), rgb(196, 168, 122)); c.lay(.6 * t * (band(.0, .3, e, .05) + band(2.9, 3.2, e, .05)), rgb(190, 162, 118)); over(c)
    def stones(c): x0, y0, wide = BAND; y = np.abs(c.y + .3); wing = y - y0 > c.x - x0; mosaic(c, c.all, np.where(wing, c.x - x0, c.y + .3), np.clip(np.where(wing, y - y0, c.x - x0), 0, wide), wide); over(c)
    x0, y0, wide = BAND; M = put((0, 0, GROUND + .07)); b.add([panel(M, box(x0, x0 + wide, -y0 - .3, y0 - .3))] + [panel(M, box(-2.4, x0 + wide, *sorted((s * y0 - .3, s * (y0 + wide) - .3)))) for s in (1, -1)], stones, fine=1.7)
    b.slab(box(-39.4, 37.7, -54.3, 53.2), GROUND, 3, paint, fine=1.); clay_ = mud(WHITE * 1.04, 9, bare=.35, flakes=.4); W = H['wall']
    for i, (a, e) in enumerate((((20.6, 52.9), (-38.9, 52.9)), ((-39.2, 52.6), (-39.2, -53.7)), ((-38.9, -54.), (20.6, -54.)), ((37.9, -36), (37.9, -25.6)), ((37.9, 24.8), (37.9, 34.6)))):
        worn(b, [a, e], (-2.5, 9.4), 1.6, .25, .25, .3, False, W, paint=clay_, seed=2 + i); d = unit(V(*e) - V(*a)); n = V(-d[1], d[0]) * .9; coping(b, [V(*a) + n, V(*e) + n], 9.25, 2.2, .7, bites=W, paint=coping_)
    for i, (x, y, rings) in enumerate(((36.9, 24.4, True), (36.9, -25.4, True), (-38.6, 52.2, False), (-38.6, -53.2, False))):
        lean = H['pillars'][i]; M = put((x, y, GROUND)) if lean is None else put((x, y, GROUND + 1.6), lean); lit = lean is None or lean[2, 2] > .6; b.on('body', lean=M); pillar(b, (0, 0, 0), 15, 2.1, ((.38, 1.5), (.72, 1.5)) if rings else (), mud(WALL * 1.04, bare=.9, brick=rgb(176, 104, 70), gain=1.35), clay(WALL * 1.08), cap=1.16)
        b.round([(0, .95), (1.1, .85), (1.5, 0)], put((0, 0, 15), UP), lambda c, lit=lit: (c.lay(c.all, IRON * .8), c.lay(band(.25, .95, c.a, .05), LIGHT_ * (1 if lit else .3)), setattr(c, 'glow', c.glow + LIGHT_ * (.9 * lit * band(.1, 1.1, c.a, .1))[:, None])), 8, w=.1, fine=.9); b.on('body')

def block(b, plan, top, roof, openings, hurt, holes=(), thick=1.5, lean=.4, seed=4, pattern=None, paint=None, nails={}, sunk=LEVEL):
    """A flat-roofed house of clay: its walls stand over the roof as a parapet with a cap of tiles."""
    clay_walls(b, plan, (-1.5, top - .5), thick, openings, hurt, lean=lean, w=.7, low=roof if not hurt else None, fine=.95, inside=lambda c: (c.lay(c.all, mix(rgb(30, 23, 17), BRICK * .52, step(6, 21, c.z))), blotch(c, 1.25, .75, .2, 5), setattr(c, 'bare', c.all * .8)), paint=hooded(paint or coat(top, seed), plan, openings, sunk=sunk), seed=seed)
    b.faces.append((plan, (-1.5, top - .5), openings, lean, hurt, nails)); cap(b, shrink(plan, lean + thick / 2), top - .55, thick + .75, .7, hurt); inner = shrink(plan, lean + thick - .2); field = bitten(inner, [(x, y, r * .95) for x, y, r, z in hurt if z < roof - 2], 2); M = put((0, 0, roof))
    if hurt: b.floor(shrink(plan, 2), .8, lambda c: (c.lay(c.all, EARTH * .2), blotch(c, 1.4, .6, .2, 5), np.subtract(c.lies, 1, out=c.lies)), fine=.5)
    b.add([panel(M, field, holes)] + [rim(M, h, 1.1, False) for h in holes] + ([rim(M, field, 1.1)] if hurt else []), pattern or inlaid(inner, rgb(102, 80, 73), rgb(84, 65, 64), seed))
# Which windows are boarded up where the palace is fortified, by their number in the wall they are in: nearly all where the original has them, and few. Three boards on each of them were letters in a row.
NAILS = {'hall': {1: ((.12, -11, 3.8),), 3: ((.22, -8, 4.2), (-.20, 13, 3.6)), 7: ((.16, 6, 4.2), (-.24, -15, 3.8))}, 'left': {2: ((.1, 16, 4.),), 5: ((.24, -5, 4.6), (-.12, -19, 4.))}, 'right': {2: ((.18, 9, 4.4), (-.2, -4, 3.8)), 5: ((0, -20, 4.2),)}}
def hall(b, H):
    """The tall house with its great door in a raised frame, and the dome."""
    g = lambda side, at, low=9.6, high=14.4, wide=1.9: grille(side, at, wide, low, high, 1.7, frame=0); gate = opening(1, 10.45, 8.4, .3, 15.6, arch=-6.4, deep=1.3, frame=0, fill=lambda c, u, v: (door_skin(c, u, v, 8.4, 15.3, 1.6, .74), np.multiply(c.glow, .45, out=c.glow)))
    low = sink if H['ruin'] else LEVEL; windows = [gate, g(1, 2.2), g(1, 18.7)] + [g(0, x + 31.5) for x in (-25.2, 3.4)] + [g(2, 8.2 - x) for x in (-25.2, 3.4)] + [g(3, 10.7 - y) for y in (7.2, -5.6)]          # few and small, as people know them: the wall between them is large and calm
    block(b, HALL, 28.2, 25.9, windows, H['hall'], H['roof'], 1.6, seed=4, paint=coat(28.2, 4, low, bare=0), nails=NAILS['hall'], sunk=low); x, y = MID
    if not H['ruin']: surround(b, 7.9, .35, 13.2, 19.2, gate, 1., paint=mud(WHITE, bare=.1))
    b.steps((11.3, .35, GROUND), (8., .35, .5), 10.4, 2, clay(STONE * 1.1))
    def drum(c): mud(WALL * .99, bare=.2, seed=9)(c); a = np.arctan2(c.L[:, 1] - y, c.L[:, 0] - x); tilework(c, c.all, a * 8.9, np.clip(c.L[:, 2] + low(c.x, c.y) - 26.2, 0, 1.9), 1.9, gone=.1)
    holes = H['dome']; shell(b, MID, [(8.9, z) for z in np.linspace(25.6, 28.6, 5)], drum, lining(MID, 25, 36, 18), holes=holes, cols=32, rows=3 if holes else 1)
    hoop(b, (x, y, 0), [(28.5, 8.4), (28.5, 9.8), (29.8, 9.8), (30.5, 8.5), (30.4, 7.7)], sign, H['ring'], 32); DOME = [(8.3, 30.), (8.6, 30.8), (8.5, 31.7), (7.95, 32.7), (7., 33.6), (5.7, 34.35), (4.2, 34.95), (2.8, 35.45), (1.7, 35.9), (1., 36.4)]
    down = sink(*MID) * H['ruin']; dark_ = lining(MID, 27.5 - down, 36. - down, 18, (-9.4, -.6, 26.4 - down, 5.6)); first = len(b.pieces); shell(b, MID, DOME, beaten(MID, 30., 36.4, 5, 3, low, 1.1), dark_, holes, .55, 44 if holes else 32, 11 if holes else 9, broken=GOLD * .55, fine=1.3); polished(b, first, 1); needle(b, (x, y, 36.1), 6.3, .86, H['spire'])
    if holes: b.add([panel(put((x, y, 26.2)), [(8.4 * math.cos(t), 8.4 * math.sin(t)) for t in np.arange(20) * np.pi / 10])], dark_, fine=.5); cage(b, MID, DOME, H['cage']); flaps(b, MID, DOME, holes, H['flaps'])

def wings(b, H):
    """Both lower houses, the strip of the army's colour round each, the awning before it, and the arcades that join them to the tall one."""
    g = lambda side, at, lit, low=7.2, high=11.4, wide=1.7: grille(side, at, wide, low, high, 1.5, lit, frame=0)          # by night lamps burn in the left one only
    out = lambda side, at, light: dark(side, at, 5., .3, 10.6, 3.2, light, deep=1.1)
    sides = {'left': (LEFT, [out(1, 8.6, .5), *(g(*q, True) for q in ((1, 15.9), (2, 4.7), (2, 19.), (3, 3.7), (3, 14.1), (0, 2.3), (0, 21.9)))]), 'right': (RIGHT, [out(1, 10.6, 0), *(g(*q, False) for q in ((1, 3.2), (0, 17.8), (0, 4.5), (3, 4.5), (3, 15.), (2, 2.1), (2, 21.7)))])}
    for i, (name, (plan, openings)) in enumerate(sides.items()):
        hurt = H[name]; block(b, plan, 23.1, 21.2, openings, hurt, H['holes'].get(name, ()), 1.4, seed=6 + i, nails=NAILS[name]); parapet(b, shrink(plan, -.1), (17.3, 18.7), hurt, 1.08, thick=.8, lean=.1, top=.3, wave=.05, paint=sign, sky=.6, seed=3)
    # Each arcade: two walls with pointed arches, and a flat roof
    for i, (y0, y1) in enumerate(((10.2, 24.4), (-23.4, -9.6))):
        hurt = H['arcade'][i]
        if hurt is None: continue
        for a, e in (((-1.9, y0), (-1.9, y1)), ((-17.4, y1), (-17.4, y0))): b.walls([a, e], (-1.5, 14.6), 1.5, [opening(0, 7.1 + s * 3.1, 4.5, .2, 11.6, arch=-4., deep=None, frame=.45) for s in (-1, 1)], hurt, closed=False, w=.4, paint=mud(WHITE, top=14, amount=.1, bare=.3), fine=.9)
        for x in (-2.6, -16.7): coping(b, [(x, y0 + .4), (x, y1 - .4)], 14.5, 2., .6, hurt, coping_)
        plan = box(-16.4, -2.9, y0, y1); b.add([panel(put((0, 0, 13.9)), plan), panel(put((0, 0, 13.3)), plan, back=True)], packed(TARRED * 1.25, 6))
    for i, (y0, y1) in enumerate(((26.6, 39.4), (-38.3, -25.8))):
        names = [f'TARP0{k + 3 * i}' for k in (1, 2, 3)]; y = (33.71, -31.44)[i]; cloth = H['awning'][i]
        if cloth: old_awning(b, (1.7, y0, 16.1), (1.7, y1, 16.1), (12.5, 0), 5.1, STRIPED(y0), bones=dict(zip(names, ((1.7, y, 16.07), (7.84, y, 11.8), (11.69, y, 10.76)))), seed=3 + i, **(dict(cols=9, rows=5) if b.garrisoned and not b.hurt and not b.fort else {}))
        elif cloth is None:          # burnt: a piece still hangs on the wall, poles lie about
            s, t = np.meshgrid(np.linspace(0, 1, 7), np.linspace(0, 1, 9)); net = np.stack([2.3 + 5.5 * s ** 1.6 + .5 * np.sin(t * 9), y0 + (y1 - y0) * (t * .62 + .1 * s), 15.8 - 9.6 * s ** .8 - 1.2 * np.sin(t * 7) * s], -1); rag(b, net, STRIPED(y0), [(7, y0 + 7.4, 7, 2.6), (4, y0 + 8.6, 11, 1.7), (8, y0 + 1, 6, 1.8)])
            b.rods([((9.6, y0 - 1., .42), (17.8, y0 + 5.4, .46))], .34, TIMBER * .66, 5); snapped(b, [((7.4, y0 + 9.6, .5), (11.5, y0 + 10.7, .6)), ((17.6, y0 + 12.8, .42), (13.6, y0 + 10.9, .5))], .32, TIMBER * .62, 5)          # its poles lie flat and apart, one of them broken: two that cross at a right angle are a gallows, or a letter

SMALL = [(7.5, 15.6), (7.8, 16.3), (7.6, 17.2), (6.9, 18.2), (5.8, 19.1), (4.4, 19.8), (2.9, 20.4), (1.7, 20.8), (.95, 21.2)]
def towers(b, H):
    """Two square towers, narrower above, with long slits on the two sides that look out, and a small dome on each. Where a corner is broken out one sees into a dark room, the ring below the dome has gone with it, and the dome leans that way."""
    def room(c): c.lay(c.all, mix(rgb(20, 15, 11), rgb(78, 56, 38), step(4, 14, c.z)), .95); c.col = c.col * (.7 + .6 * cloud(c.P, .5, 5, 2))[:, None]; c.lies -= 1; c.bare = c.all
    for name, plan in TOWERS.items():
        hurt = H['tower'].get(name, []); outer = 2 if name == 'a' else 0; slit = lambda side, at: dark(side, at, 9.6, 5.3, 6.9, light=1., colour=rgb(255, 202, 46), frame=0, deep=.35); inner = 2 - outer; x, y = TIPS[name]; holes = H['small'].get(name, ()); stand = H['lean'].get(name, np.eye(4)); b.on('body', lean=stand)
        openings = [slit(1, 9.9), slit(outer, 9.6 if name == 'b' else 9.5), *(grille(side, at, 1.2, 7., 9.8, 1.2, False, frame=0) for side, at in ((inner, 9.5), (3, 9.8)))]
        clay_walls(b, plan, (-1.5 if name not in H['lean'] else 1., 14.8), 1.8, openings, hurt, lean=1.7, w=.8, low=14. if not hurt else None, fine=.95, paint=hooded(coat(15.2, 7, top=12), plan, openings), inside=room if hurt else None, seed=5 + outer)
        cap(b, shrink(plan, 2.3), 14.7, 1.7, .6, hurt); field = bitten(shrink(plan, 2.4), [(u, v, r * .95) for u, v, r, z in hurt if z < 12], 3); M = put((0, 0, 14.3)); b.add([panel(M, field)] + ([rim(M, field, 1)] if hurt else []), lambda c, x=x, y=y, hurt=hurt: (packed(TARRED * 1.1, 7)(c), hurt and (c.lay(step(7.7, 7.4, np.hypot(c.L[:, 0] - x, c.L[:, 1] - y)), rgb(15, 11, 9)))))
        if hurt: b.floor(shrink(plan, 1.9), 1.5 - (stand @ (x, y, 0, 1))[2], room, fine=.5); b.add([panel(put((0, 0, 13.2)), field, back=True)], room, fine=.4); snapped(b, H['joists'].get(name, []), .42, TIMBER * .62, 4)
        b.on('body', lean=stand @ H['slump'].get(name, np.eye(4))); hoop(b, (x, y, 0), [(14.2, 7.9), (15.2, 8.1), (15.8, 8.), (15.9, 7.2)], clay(WALL * .98), H['gap'].get(name, ()), 24, .15); first = len(b.pieces); dark_ = lining(TIPS[name], 14.5, 20.6, 12)
        shell(b, TIPS[name], SMALL, beaten(TIPS[name], 15.6, 21.2, 5, 9 if name == 'a' else 14, size=.9), dark_, holes, .5, 30 if holes else 26, 9 if holes else 7, broken=GOLD * .55, fine=1.2); polished(b, first, 1)
        if holes: cage(b, TIPS[name], SMALL, H['cages'][name], .24); flaps(b, TIPS[name], SMALL, holes, H['bent'][name], seed=4)
        needle(b, (x, y, 20.9), 5.8, .74, H['tip'].get(name)); b.on('body')

def things(b, H):
    """The pool, a chimney where the game's smoke rises, and what people live with: a carpet under one awning, crates under the other, jars."""
    basin(b, (12.2, 24.2), (-5.7, 6.2), 3.5, bites=H['pool'], coat=mud(WHITE, bare=.15, splash=1.5))
    b.on('body', lean=H['chimney']); b.stack(box(-19.4, -16.9, -39.6, -37.1), [(20.8, 0), (24.6, .15)], mud(WALL, bare=.5)); b.stack(box(-19.7, -16.6, -39.9, -36.8), [(24.3, 0), (24.9, 0)], coping_, w=.15); b.box((-18.8, -17.5), (-39., -37.7), (24.8, 25.), DARK * .6, w=.02); b.on('body')
    for what in H['things']:
        if not b.fort or what in (tea, arms) or what is roofs and not b.hurt: what(b)

def tea(b):
    """Under the awning on the left: a carpet with cushions round a brass tray"""
    rug(b, (8.6, 33.2, GROUND), 10.4, 7.6, 90); b.round([(0, .5), (.9, .4), (1., 1.5), (1.15, 1.5), (1.15, 0)], put((8.6, 33.2, .3), UP), metal(GOLD * .9), 12, w=.05); cushion = solid([[(a * k, c_ * k, z) for a, c_ in ((1.1, .9), (-1.1, .9), (-1.1, -.9), (1.1, -.9))] for z, k in ((0, .9), (.45, 1), (.9, .75))], .1)
    for i, (x, y, t) in enumerate(((5.9, 33.6, 8), (8.9, 36.3, 80), (11.2, 32.2, -12))): b.add(cushion, [rgb(150, 54, 40), rgb(196, 138, 62), rgb(70, 96, 92)][i], put((x, y, .25), turned(('z', t))))
    pot(b, (3.6, 27.9, GROUND), 3.3); pot(b, (5.4, 27.2, GROUND), 2.5, rgb(150, 100, 70))
def arms(b):
    """Under the one on the right: crates and drums"""
    green = rgb(118, 122, 84); boxes(b, [(6.2, -35.3, GROUND, 4), (6.5, -35., 3.3, 16)], (5.2, 4.2, 3.2), green); boxes(b, [(11.6, -28.9, GROUND, -14)], (4.2, 4.2, 3.6), WOOD * 1.1); drums(b, [(10.9, -35.6, GROUND), (12.9, -33.3, GROUND)], RUSTY, 1.5, 4.2)
def roofs(b):
    """On the roofs: the way up, a cistern, carpets that air over an edge"""
    b.box((-28.6, -23.8), (-3.2, 2.6), (25.7, 28.9), mud(WALL * .97, bare=0), w=.4, top=.2); b.box((-23.9, -23.5), (-1.8, 1.2), (25.9, 28.3), planks(TIMBER * .9, .8, level=False), w=.1); b.tank((-17.6, 38.4, 21.2), (-17.6, 38.4, 24.6), 2.2, clay(rgb(168, 128, 88)), 14); b.box((-7.2, -2.4), (26., 29.6), (21.1, 21.5), planks(TIMBER, .9), w=.1)
    for plan, x, wide, long, one in ((HALL, -24.6, 4.2, 7.4, rgb(140, 50, 38)), (RIGHT, -12.2, 3.8, 5.2, rgb(60, 88, 90))):
        y, z = plan[0][1], {-10.1: 28.4, -42.: 23.3}[plan[0][1]]; draped(b, (x, y, z), wide, long, one)
def door(b):
    for x, y, h, k in ((10.2, 7.4, 3.5, 1), (11.3, 9.2, 2.7, .85), (10.2, -6.9, 3.4, .95)): pot(b, (x, y, GROUND), h, rgb(176, 112, 74) * k)

def fallen(b, H):
    """What lies where something has come down"""
    for x, y, r, high, n in H['rubble']: rubble(b, (x, y, 0), r, high, int(n * (.4 if b.fort else 1)), seed=int(abs(x * 7 + y)), colour=WALL * .92, burnt=.45 if b.state == 'damaged' else .55)
    for x, y, z, r, high, n in H['above']: rubble(b, (x, y, z), r, high, int(n * (.4 if b.fort else 1)), seed=int(abs(x * 5 + y)), colour=WALL * .8, burnt=.7)
    for x, y, r, n in H['litter'] * (not b.fort): litter(b, (x, y, GROUND), r, n, seed=int(abs(x * 3 + y)))
    if H['rafters']: snapped(b, H['rafters'])          # all of them lie across the line of sight of who plays, which comes from +X -Y
    for at, turns, big in H['shards']: dome_shard(b, put(at, turned(*turns)), big, paint=lambda c: (c.lay(c.all, GOLD * .72, .6), blotch(c, 1.25, .6, .25, 4), np.multiply(c.col, (1 - .3 * ridges(np.arctan2(c.b, c.a + big * .8) * big, 3.1) ** 3)[:, None], out=c.col)), seed=int(at[0]) % 7)

def garrison_(b, H):
    """Men are in it: rifles look out of the slits of the towers and out of the windows, bags lie at the towers' feet, wire on the towers and over the great door."""
    guns = [((x, 53.1, 6.1), (0, 1)) for x in (25., 29.3, 33.4)] + [((38.5, y, 6.1), (1, 0)) for y in (40.4, 44.1, 47.6, -49.2, -45.2, -41.4)] + [((x, -54.4, 6.1), (0, -1)) for x in (26.2, 30., 33.9)]; guns += [((-2.6, 42.7, 9.2), (0, 1)), ((-4.2, -41.8, 9.2), (0, -1)), ((-21.7, 39.2, 9.2), (-1, 0)), ((-21.7, 28.8, 9.2), (-1, 0)), ((-21.7, -27.4, 9.2), (-1, 0)), ((-21.7, -37.9, 9.2), (-1, 0)), ((-31.3, 7.2, 12.6), (-1, 0)), ((-31.3, -5.6, 12.6), (-1, 0))] * (not H['ruin'])
    guns = [(V(*at), V(*d, .0)) for i, (at, d) in enumerate(guns) if not any(np.hypot(at[0] - x, at[1] - y) < r + 1 for q in ('hall', 'left', 'right') for x, y, r, z in H[q]) and not any(np.hypot(at[0] - x, at[1] - y) < r + 1 for name in 'ab' for x, y, r, z in H['tower'].get(name, []))]
    sway = [V(.28 * math.sin(i * 2.3), .28 * math.cos(i * 3.1), .07 * math.sin(i * 1.7)) for i in range(len(guns))]; b.rods([(at - d * .8, at + (d + s * (1, 1, 0)) * 3.2 + (0, 0, s[2] * 3)) for (at, d), s in zip(guns, sway)], .3, IRON * .55); b.rods([(at - d * .8 - (0, 0, .2), at + (d + s * (1, 1, 0)) * 1.1 + (0, 0, s[2] - .2)) for (at, d), s in zip(guns, sway)], .46, TIMBER * .9)
    for s in (1, -1):          # four breastworks round each tower, a way through between them
        for a, e in (((43.5, 30.6), (43.5, 43.1)), ((43.5, 43.8), (43.5, 56.2)), ((39.8, 57.8), (27.2, 57.8)), ((25.9, 58.4), (13.5, 57.2))): sacks(b, [(x, s * y - .6) for x, y in ((a, e) if s > 0 else (e, a))], 5, .1, .83, thick=3.4, top=1.3)
    high = 15.1 + 3.3 * b.fort
    for name, s in (('a', 1), ('b', -1)):
        if name in H['lean']: continue
        y = TOWERS[name][2 if s > 0 else 0][1] - 2.1 * s; cut = H['tower'].get(name, []); wired(b, (37.3, TIPS[name][1] + 1 * s), (37.3, y), high, cut, 3.2); wired(b, (36.8, y), (29, y), high, cut, 3.2)
    if not b.fort: [wired(b, (x, -9.), (x, 9.6), lambda x, y: 28.2 - sink(x, y) * H['ruin'], H['hall'], 3.2) for x in (7.2, -30.6)]
def fortify(b, H):
    """Bags round the yard, on the house and on the towers, wire on all roofs, planks over doors and windows, crossed beams against tanks before the pool."""
    end = 12.6 if b.garrisoned else 33.; gone = [(x, y, r * .7) for x, y, r, z in H['wall'] if r > 7]; sacks(b, [(end, 56.3), (-42.9, 56.3), (-42.9, -57.1), (end, -57.1)], 5, .1, .77, thick=2.3, top=1.3, inner=False, cut=gone); down = lambda x, y: 27.9 - sink(x, y) * H['ruin']
    ring = shrink(HALL, .5); sacks(b, ring, 7, down, .8, closed=True, thick=2.7, top=1.2, cut=[(x, y, r + 1) for x, y, r, z in H['hall']])
    for plan, z, hurt in ((shrink(ring, .9), lambda x, y: 5.5 + down(x, y), H['hall']), (shrink(LEFT, 1.2), 23., H['left']), (shrink(RIGHT, 1.2), 23., H['right'])):
        for a, e in zip(plan, np.roll(plan, -1, 0)): wired(b, a, e, z, hurt)
    for name, plan in TOWERS.items():
        b.on('body', lean=H['lean'].get(name)); sacks(b, shrink(plan, 1.), 4, 15.1, .86, closed=True, thick=2.5, top=1., cut=[(x, y, r) for x, y, r, z in H['tower'].get(name, [])]); b.on('body')          # as high as a man's breast: the dome sits half hidden in it
    for i, (x, y, turn, over) in enumerate(((23.5, 11.4, 30, 80), (16.2, 14.6, 72, -74), (35.4, 14., 52, 62), (22.2, -26.2, 24, 0), (28.4, -31, 66, -80), (9.8, -24.8, 48, 0))): crossed(b, (x, y, GROUND), turn, 9.4 - .5 * (i % 3), 6.4 - .5 * (i % 2), (('x', over), ('z', turn)) if H['ruin'] and over else None, 3 + i)
    if not H['ruin']:
        for plan, z, openings, lean, hurt, nails in b.faces: boards(b, plan, z, openings, nails, lean, hurt)
        across(b, put((8.9, .35, 0), np.stack([V(0, 1., 0), up_, V(1., 0, 0)], 1)), ((-.3, 2.6, 3, 10.6, 1.4), (.5, 4.7, -6, 9.4, 1.3), (-.4, 7.2, 11, 11.2, 1.5), (.9, 9.6, 5, 8.6, 1.2), (-.2, 11.4, -9, 9.8, 1.3)), rgb(188, 140, 86))
    for x, y, t in ((-2.2, 38.6, 0), (-2.2, -37.6, 0)):
        if not any(np.hypot(x - u, y - v) < r + 2 for q in ('left', 'right') for u, v, r, _ in H[q]): heavy_gun(b, (x - 1.5, y - 1.2, 21.3), t)
def sink(x, y): return 5.2 + 2.2 * np.clip((x + 32) / 40, 0, 1) + 1.6 * np.clip((5 - y) / 15, 0, 1)          # so much the tall house gives way in the ruin, most on its right in front
def wired(b, a, e, z, gone=(), high=4.):
    """Barbed wire on top of a wall, where it still stands"""
    a, e = V(*a[:2]), V(*e[:2]); long = np.linalg.norm(e - a); t = np.linspace(0, long, int(long) + 2); p = a + (e - a) * (t / long)[:, None]; on = ~np.any([np.linalg.norm(p - g[:2], axis=1) < g[2] for g in gone], 0) if len(gone) else np.ones(len(t), bool)
    for i, j in np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2):
        if j - i > 4: wire_on(b, p[i], p[j - 1], *((z(*p[i]), z(*p[j - 1])) if callable(z) else (z, z)), high, high * .62)

def casts(b, H):
    """Simple bodies, a little inside what one sees, that throw the shadow"""
    c = lambda plan, z: b.casts(plan, z); cut = lambda plan, bites: bitten(plan, [(u, v, r * .95) for u, v, r, *_ in bites], 2) if bites else plan
    def house(plan, top, hurt, t=.9): c(cut(shrink(plan, t), hurt), (-1, top)); c(shrink(plan, t + .2), (-1, min(z for *_, z in hurt) - 1)) if hurt else None
    def half(at, *rings):
        o = [(math.cos(a), math.sin(a)) for a in np.arange(12) * 2 * np.pi / 12]; b.cast.append(solid([[(at[0] + u * r, at[1] + v * r, z) for u, v in o] for z, r in rings], 0))
    house(HALL, 27.9, H['hall'])
    half(MID, (26, 9.4), (29.6, 9.5), (32.6, 7.6), (35.4, 2.2)); H['spire'] is None and half(MID, (35.3, .7), (42.2, .2))
    for sh in [sh for body in b.cast for sh in body] if H['ruin'] else (): sh.at[:, 2] -= (sink(*sh.at[:, :2].T) + .5) * np.clip((sh.at[:, 2] - 6) / 14, 0, 1)          # so far only those of the tall house, which gives way
    house(LEFT, 22.8, H['left']); house(RIGHT, 22.8, H['right'])
    for name, plan in TOWERS.items():
        first = len(b.cast); house(plan, 14.8, H['tower'].get(name, []), 1.6); half(TIPS[name], (14, 7.5), (17, 7.3), (20.5, 1.8)); b.hurt or half(TIPS[name], (20.4, .6), (26.5, .2)); M = H['lean'].get(name)
        for body in b.cast[first:] if M is not None else (): [(sh.at.__setitem__(slice(None), toolbox.v_lean(M, sh.at))) for sh in body]
    for i, (y0, y1) in enumerate(((10.2, 24.4), (-23.4, -9.6))):
        if H['arcade'][i] is None: continue
        c(box(-17, -2.3, y0, y1), (11.8, 14.6))
        for x in (-16.7, -2.6): [c(box(x - .5, x + .5, v - .6, v + .6), (-1, 12)) for v in ((y0 + y1) / 2,)]
    for a, e in (((20, 52.2), (-38.6, 52.2)), ((-38.5, 52.4), (-38.5, -53.4)), ((-38.6, -53.3), (20, -53.3)), ((37.2, -35), (37.2, -25.6)), ((37.2, 24.8), (37.2, 34.6))):
        t = np.linspace(0, 1, 40); p = V(*a) + (V(*e) - V(*a)) * t[:, None]; on = ~np.any([np.linalg.norm(p - g[:2], axis=1) < g[2] for g in H['wall']], 0) if H['wall'] else np.ones(40, bool)
        for i, j in np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2): q, w = p[i], p[j - 1]; n = unit(V(-(w - q)[1], (w - q)[0]) + 1e-9) * .5; o = np.array([q - n, w - n, w + n, q + n]); c(o if turning(o) > 0 else o[::-1], (-1, 9.4))
    for (x, y), lean in zip(((36.9, 24.4), (36.9, -25.4), (-38.6, 52.2), (-38.6, -53.2)), H['pillars']):
        if lean is None: c([(x + 1.5 * math.cos(a), y + 1.5 * math.sin(a)) for a in np.arange(5) * np.pi / 2.5], (-1, 15))
    for i, y in enumerate((33., -32.)):
        if H['awning'][i]: b.cast.append(solid([[(2, v, 15.6), (14.4, v, 10.3), (14.4, v, 10.1), (2, v, 15.3)] for v in (y - 6.2, y + 6.2)], 0))
    if b.fort and not H['hall']: c(shrink(HALL, .9), (27, 33.3)); [c(shrink(plan, 1.5), (14, 18.4)) for plan in TOWERS.values()]
    if b.garrisoned: [c(box(*q), (-.5, 3.9)) for s in (1, -1) for q in ((40.8, 42.9, *sorted((s * 31.6 - .6, s * 42. - .6))), (40.8, 42.9, *sorted((s * 44.8 - .6, s * 55.2 - .6))), (28., 39., *sorted((s * 55. - .6, s * 57.2 - .6))), (14.6, 25., *sorted((s * 55. - .6, s * 57.2 - .6))))]
    c(box(12.6, 23.8, -5.3, 5.8), (-1, 3.2)); c(box(-19.2, -17.1, -39.4, -37.3), (20, 24.7))

CALM = dict(wall=[], pillars=[None] * 4, hall=[], roof=[], dome=[], ring=[], spire=None, left=[], right=[], holes={}, arcade=[[], []], awning=[True, True], tower={}, small={}, lean={}, tip={}, pool=[], dry=False, chimney=None, ruin=False, things=(tea, arms, roofs, door), rubble=[], above=[], rafters=[], shards=[], litter=[], ashes=[], cage=[], flaps=[], cages={}, bent={}, joists={}, gap={}, slump={})
# Hit in five places: the corner of the tall house with the roof behind it, where the fire is; the dome; the wing on the left, whose awning has burnt; both towers, of which the left one sinks; the yard's wall. A pillar of the gate lies across the way in.
LEANS = lambda name, x, y, down: put((.07 * x, -.07 * y, -down)) @ spin((*TIPS[name], 14.6), ('x', y), ('y', x))          # a small dome that leans towards the corner which has gone from under it, by x and y degrees ahead and to the right
HURT = dict(CALM, wall=[(5, 52.9, 6.5, 1.8), (37.9, -31, 4, 3.4), (-39.2, -18, 6, 3), (-12, -54, 5, 3.6)], pillars=[lying(-80, 84), None, None, None], hall=[(8.2, -10.1, 10, 16.2)], dome=[(-4.6, -5.2, 34.1, 3.), (-2.9, -2.6, 33., 1.9), (-7., -7.7, 32.6, 2.), (-16.6, -4.2, 33.2, 2.5)], spire=spin((*MID, 36.9), ('x', 16), ('y', 12)),
            cage=[(-66, 30.2, 35.5), (-50, 30.2, 33.1), (-50, 35.9, 34.9), (-35, 30.2, 35.6), (-18, 30.2, 34.9), (216, 30.2, 35.2)], flaps=[(-78, 33, 12, 2.6, 1.3), (-9, 33.3, 172, 2.3, 1.6), (-40, 35.3, -84, 2., 1.2), (-58, 31.2, 76, 1.8, 1.3), (232, 33.4, 190, 2., 1.2)],
            left=[(2.1, 42.9, 8, 11.5)], holes={'left': [ragged(-8.4, 34., (4.4, 3.2), 5)]}, awning=[None, True], tower={'a': [(39.3, 34.2, 6.2, 9)], 'b': [(39.3, -55.2, 8.5, 6.5)]}, small={'b': [(34.4, -50.2, 18.2, 3.2), (36.4, -51.9, 15.8, 2.8)]}, gap={'b': [(35.2, -50.9, 14.9, 3.8)]}, slump={'b': LEANS('b', 7, 7, .3)}, lean={'a': put((0, .5, -2.2)) @ spin((29.7, 44, 0), ('x', -3.5), ('y', 3))}, tip={'b': spin((29.6, -45.3, 21.5), ('x', 16), ('y', 4))},
            cages={'b': [(-70, 15.8, 20.3), (-48, 15.8, 17.4), (-26, 15.8, 20.1)]}, bent={'b': [(-84, 17.6, 10, 2., 1.1), (-8, 17.7, 172, 1.7, 1.2), (-50, 20., -86, 1.5, .8)]}, joists={'a': [((33., 36., 13.5), (37., 40., 13.5)), ((35.6, 36., 13.4), (36.5, 36.9, 12.9))], 'b': [((29.6, -53.3, 13.6), (37., -45.9, 13.6)), ((32.4, -53.3, 13.5), (36.9, -48.8, 13.4)), ((34.8, -53.3, 13.4), (35.8, -52.3, 12.8)), ((37.2, -50.6, 13.4), (36.5, -51.3, 12.7))]},
            pool=[(24.2, -5.7, 1.7, 2.3)], things=(arms, roofs, door),
            rubble=[(11.2, -12.5, (4.6, 3.8), 2.3, 18), (5, 49.5, (6, 4.5), 2., 16), (38.8, 31.5, (2.4, 5), 1.8, 12), (39.2, -52.2, (3., 2.5), 1.9, 13), (38., -31, (2.6, 3.6), 1.3, 9), (-38.6, -18, (1.6, 5), 1.3, 8), (-12, -53.6, (4, 1.4), 1.2, 7)],
            above=[(4.4, 5, 25.6, (3, 3.4), 1.2, 8), (33.8, -49.8, 1.2, (4, 4), 3., 10)], ashes=[(8.6, -12, 6.6, 5.6), (9, 32, 9, 8), (5, 47, 8, 6), (38, 30, 5, 8), (38, -53, 6, 6)], litter=[(13, -14, (7, 4), 10), (10, 38, (7, 7), 10), (30, 26, (7, 7), 10)], rafters=[((5.4, 3, 25.), (6.1, -3.4, 23.8)), ((1.8, 1, 25.), (2.5, -7.4, 23.4)), ((-12, 32, 21.6), (-4.6, 36.4, 20)), ((2.6, 42, 8.4), (8, 48.6, 1))])
# The tall house has sunk on its right, and its dome has burst open in front with the ring; the left wing has fallen in to its outer side and the arcade beside it lies; both towers have lost the corner in front, and their domes lean into the gap; both pillars of the gate are out of line. The pool and the band of stones on its right lie free, as people know them.
RUIN = dict(HURT, ruin=True, wall=[(5, 52.9, 11, 1.4), (-22, 52.9, 5, 4), (37.9, -31, 7, 1.8), (37.9, 31, 5, 2.4), (-39.2, -18, 9, 2), (-39.2, 30, 6, 3), (-12, -54, 8, 2), (12, -54, 4, 4)], pillars=[lying(-80, 84), lying(38, 14), None, lying(25, 7)], hall=[(8.2, -10.1, 15, 8), (8.2, 10.7, 6, 19), (-31.5, -10.1, 7, 18)], dome=[(-2.8, -6.6, 32.6, 6.2), (-17.2, 5, 35, 3.)], ring=[(-3., -6.6, 29.3, 5.8)], spire=put((0, 0, -.8)) @ spin((*MID, 36.9), ('x', -32), ('y', -20)),
            cage=[(-88, 28.6, 34.9), (-70, 28.6, 35.4), (-53, 28.6, 31.8), (-36, 28.6, 33.4), (-19, 28.6, 35.3), (-2, 28.6, 34.6), (-45, 35.9, 34.6)], flaps=[(-92, 32.4, 16, 3., 1.6), (6, 32.9, 168, 2.8, 1.8), (-36, 35.6, -84, 2.2, 1.5)],
            left=[(2.1, 42.9, 13, 5.5), (-21.9, 42.9, 9, 8), (-21.9, 23.9, 5, 15)], right=[(2.1, -22.9, 8, 12), (-21.9, -42., 5, 16)], holes={'left': [ragged(-13.2, 30.4, (4.4, 3.4), 5)], 'right': [ragged(-7.6, -30.5, (4, 3.4), 4)]}, arcade=[None, [(-1.9, -16.5, 5, 9.5)]], awning=[None, None], tower={'a': [(39.3, 34.2, 11, 4.5), (20.2, 53.9, 6, 9)], 'b': [(39.3, -55.2, 10.5, 4.5), (39.3, -35.5, 7, 8.5)]},
            small={'a': [(34.3, 39.3, 18, 4.2), (36.3, 37.4, 15.8, 3.2)], 'b': [(34.2, -50., 18, 4.4), (36.4, -51.9, 15.8, 3.2)]}, gap={'a': [(35.2, 38.4, 14.9, 4.8)], 'b': [(35.2, -50.9, 14.9, 5.)]}, slump={'a': LEANS('a', 9, 9, .8), 'b': LEANS('b', 12, 11, 1.)}, lean={'a': put((0, 1.5, -3.6)) @ spin((29.7, 44, 0), ('x', -5), ('y', 5))}, tip={'a': spin((29.6, 44, 21.5), ('x', -14)), 'b': spin((29.6, -45.3, 21.5), ('x', 20), ('y', 8))},
            cages={name: [(-82, 15.8, 19.9), (-62, 15.8, 18.6), (-40, 15.8, 17.2), (-16, 15.8, 20.1)] for name in 'ab'}, bent={name: [(-96, 17.6, 12, 2.3, 1.3), (6, 17.7, 170, 2., 1.4), (-48, 20.4, -86, 1.6, .9)] for name in 'ab'}, joists={'a': [((28., 36., 13.6), (37., 45., 13.6)), ((31.6, 36., 13.5), (35., 39.4, 13.1)), ((37.2, 40.4, 13.4), (36., 39.2, 12.4))], 'b': [((26.8, -53.3, 13.6), (37., -43.1, 13.6)), ((30.4, -53.3, 13.5), (33.6, -50.1, 13.)), ((37.2, -47.6, 13.4), (35.4, -49.4, 12.6)), ((33.8, -53.3, 8.), (36.8, -50.4, 6.4))]},
            things=(door,), chimney=spin((-18, -38.4, 21), ('x', 14)),
            rubble=[(10.2, -11.8, (6.6, 5.4), 4.4, 28), (6, 47.5, (10, 7), 3.6, 26), (-9.5, 17.4, (9, 6), 3.4, 28), (-23, 46.5, (5, 5), 3, 14), (38.8, 32, (3.4, 7), 3., 18), (39, -36, (3., 4), 1.8, 10), (39.6, -51.4, (3.6, 3.3), 2.8, 17), (5, -34.5, (5, 5), 1.6, 12), (-38.8, -18, (1.8, 7), 1.6, 10), (-12, -53.8, (7, 1.5), 1.4, 9), (31.5, -8.5, (3.2, 2.8), 1.2, 8)],
            above=[(33.4, -49.4, 1.2, (4.6, 4.6), 3.4, 12), (33.4, 39.6, 1.2, (4.6, 4.6), 3.4, 10)], ashes=[(8.5, -12, 8, 6), (8, 34, 13, 10), (3, 47, 13, 7), (37, 30, 8, 12), (37, -32, 8, 9), (-10, 17, 11, 8), (-28, 44, 9, 9), (31, 6, 7, 7), (38, -54, 7, 6)], litter=[(28, -19, (8, 9), 16), (12, 35, (10, 10), 18), (29, 14, (8, 10), 14), (-26, 16, (8, 10), 8)], rafters=[((4.6, 8, 17.4), (5.3, .4, 15.4)), ((.4, 6, 17.8), (1.4, -3.6, 15)), ((-4, 2.5, 18), (-3.2, -7.2, 16.6)), ((3.4, -17., .8), (13.8, -9, 4.4)), ((8.4, -12.6, 4.8), (16.6, -7.4, 1.6)), ((-12, 32, 14), (-3.6, 37, 13)), ((-7, 39, 12), (1, 47, 4)), ((4, 40, 9), (9, 48, 2)), ((-13, 13, 1), (-6, 21, 5)), ((-12, 12, 3), (-3.6, 21, 1.4)), ((35, 29.6, 9.4), (43.4, 36.4, .6))], shards=[((26.5, -17., 3.2), (('y', -52), ('z', -40)), 8.5), ((31.5, -28.5, 2.4), (('y', -60), ('z', 60)), 7.4)])
BURNS = {'whole': [], 'damaged': [(6, -7, 23, 13), (8.4, -4, 15, 9), (-4, -8, 29, 9), (-16.6, -5, 32, 7), (4, -12, 14, 9), (4, 33, 8, 13), (2, 42, 17, 11), (-8, 34, 22, 10), (5, 50, 1, 13), (34.5, 39, 15, 10), (39, 33, 8, 9), (36, -51, 14, 11), (39.5, -53, 6, 9), (33, -49, 19, 6), (9, -12.5, .5, 9), (10, 31, .5, 10), (40, 28, .5, 11), (-39, -18, 4, 9), (-12, -54, 4, 9), (27, -10, .5, 6), (-9, -42, 14, 8), (-3, -35, 21.4, 8), (-17, -27, 21.4, 6), (1, -24, 20, 7), (31, -55, 8, 5), (38.5, -42, 4, 6), (-24, -10, 13, 7), (-4, -23, 20, 6), (8.5, 6, 20, 5), (38, 46, 10, 6), (-30, -53, 6, 6), (16, -54, 3, 7), (0, 24, 9, 6), (-38, 20, 7, 7)],
         'ruin': [(4, -6, 20, 19), (8.4, 0, 12, 12), (-2, -9, 24, 10), (-17, 5, 30, 5), (2, -12, 10, 13), (-28, -9, 22, 9), (2, 34, 8, 16), (-6, 38, 16, 17), (-20, 42, 12, 11), (-9, 17, 4, 13), (5, 50, 1, 16), (33, 39, 13, 14), (40, 32, 5, 13), (35, -40, 14, 13), (39, -52, 9, 11), (9, -12, .5, 11), (5, -34, 6, 12), (-3, -30, 21, 11), (-18, -40, 20, 8), (10, 31, .5, 14), (38, 24, .5, 13), (39, -30, 2, 11), (-39, -18, 4, 12), (-12, -54, 4, 12), (30, 4, .5, 10), (-34, 30, 3, 11), (-9, -42, 12, 10), (-14, -35, 21.2, 9), (28, -55, 9, 7), (38.5, 46, 9, 8), (-30, -53, 5, 8), (16, -54, 3, 9), (-20, -23, 14, 8), (-38, 20, 6, 9), (-24, 10, 16, 8)]}
def models():
    """The game has a name of its own for each of them, and not by one rule: what has happened to it (d, e), night (n), snow (s), men in it (g, and x where it is fortified)"""
    out = {}
    for state, d in (('whole', ''), ('damaged', 'd'), ('ruin', 'e')):
        plain = [f'{d}{n}' for n in ('', 's', 'n', 'ns')]; manned = {'': ['g', 'sg', 'ng', 'gns'], 'd': ['dg', 'dsg', 'dgn', 'dgns'], 'e': ['eg', 'esg', 'eng', 'ensg']}[d]
        out |= {k: [f'ubpalace{look}{"_" * bool(n)}{n}' for n in names] for k, look, names in ((state, '', plain), (f'garrison_{state}', '', manned), (f'fort_{state}', 'eg', plain), (f'fort_garrison_{state}', 'egx', plain))}
    return out
REPLACES = models()
# Of the game's wire, boards and barricades nothing stays, though one sees through them. Where men are in it and it has snowed the bones of its awnings lie elsewhere than by day: there they hang still.
WIRES = {'fort': ['1BLOCKEDWINDOW0', '1BARBWIRE01', '1BARICADEX01'], 'garrison': ['BWRSM_LT', *(f'BWRSM_LT0{i}' for i in range(1, 8))]}
LOOKS = {'whole': dict(bright=.95), 'damaged': dict(bright=1., dusty=.26), 'ruin': dict(bright=.94, dusty=.32)}
def make(state='whole'):
    """Hall and left wing of the ruin sink: whatever belongs to them is built first and then gives way."""
    fort, garrison = 'fort' in state, 'garrison' in state; now = state.replace('fort', '').replace('garrison', '').strip('_') or 'whole'; H = {'whole': CALM, 'damaged': HURT, 'ruin': RUIN}[now]
    lighter_pictures({'whole': 82 if fort else 85}.get(now, 70 if fort else 77)); b = Building(mud(), now, hidden=WIRES['fort'] if fort else WIRES['garrison'] if garrison else [], pages=2); b.fort, b.garrisoned, b.faces = fort, garrison, []; b.soot = BURNS[now]; b.look |= dict(side=.97, deep=.42, dusty=.22) | LOOKS[now]
    court(b, H); first = len(b.pieces); hall(b, H)
    if now == 'ruin': sunk(b, sink, 6, 20, b.pieces[first:])
    wings(b, H); towers(b, H); things(b, H); fallen(b, H)
    for on, part in ((garrison, garrison_), (fort, fortify), (True, casts)):
        if on: part(b, H)
    if b.hurt: sooty(b, *{'damaged': (.64, .74), 'ruin': (.66, .95)}[now])
    return b
