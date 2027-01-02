# The second half of the Asian towns, on top of asia_parts.py, so that both halves are one town by one hand. Our own drawing throughout: no writing and no real sign. Where a shop has a board, it shows a picture of what it sells (a bowl, a fish, a lamp), as streets have it for people who cannot read.
#
# house                          as that of asia_parts.py, with hollow shadows for what is open (`shades`)
# Building: singe, weather       soot and pits over all of a house that is hit, years of rain on its roofs; `unlit` for a house that is dark by night in the game
# pierce, fallen, cover          holes without long thorns, heaps of stones and no smooth hills, the rim of a torn roof
# old, moss, shingled            paint: old plaster that has come off in patches, a roof with moss on it, a roof of round tiles
# signboard, hanging, gantry     a board with pictures, lit at night; one that stands out from a wall; one that stands on a roof on its frame
# coolers, duct, turbine         what stands on roofs: a row of large fans in a box, a sheet duct, a round vent
# comb                           an aerial with many teeth
# escape                         iron stairs and landings along a wall
# skirt, slopes                  a roof that goes round a house between two storeys; one with a ridge, which can be torn and sag
# tall, leaves, panes, plain     a window with two leaves of wood, the leaves alone, several windows in one bay, a bare wall
# balustrade, horns, posts       of the old way of building
from houses.asia_parts import *
from buildings.china_parts import RED, GOLD, lacquer, rubble, specks
from houses import asia_fits, asia_parts
from houses.asia2_fits import PARTS

asia_fits.PARTS.update(PARTS)
OPEN = 'cbnhongk01', 'cbnsubst'                                         # with soldiers inside these look as without
HOUSES = {house: how + ' whole damaged ruin rubble held held_damaged' * (house not in OPEN) for house, how in dict(cbnaptunit='shutter_house', cbntbuil='town_pagoda', cbnretal01='billboard_store', cbnelecrtl='lamp_corner', cbnapart01='laundry_flats', cbapt01='aerial_flats', cbnretal03='noodle_office', cbnretal04='four_boards', cbngasst='roadside_fuel', cbfwfctry='rocket_works', cbntraist='twin_platform', cbniteclub='violet_club', cbngovbuil='red_gate_hall', cbndealers='turntable_cars', cbnaptcom='bridge_flats', cbnhongk01='needle_tower', cbntvstat='dish_tower', cbnsubst='under_street').items()}
UNLIT = 'cbntbuil', 'cbnretal03', 'cbnretal04', 'cbnhongk01'                            # these have no models for the night in the game, and so no light in their windows
def few(m, g='dg'): return {'whole': [m, f'{m}_g'], 'damaged': [f'{m}_d', f'{m}_{g}'], 'ruin': [f'{m}_e'], 'rubble': [f'{m}_r']}       # a house that has no models of its own for night and snow
OLD, MOSS, DEEP, TERRA, RUSTY, FROSTED = rgb(168, 160, 142), rgb(92, 104, 84), rgb(52, 86, 76), rgb(158, 104, 86), rgb(126, 76, 58), rgb(178, 180, 174)


EVENING = V(1., .93, .66)                                                # the light in the windows of this town: paler than the toolbox's lamps


# ---------------------------------------------------------------- weather and fire
def singe(c, fires, much, seed=51):
    """A house that has been shot at is black in more places than where it is open: soot drawn upwards, thick near the fires (x, y, z, radius), smoke between them, and small pits. much: 0 to 1"""
    up = np.abs(c.N[:, 2]) < .6; P = c.P * np.where(up[:, None], V(1, 1, .42), 1.); k = (cloud(P, .105, seed, 3) - .5) * 3.4 + (cloud(P * np.where(up[:, None], V(1, 1, .5), 1.), .42, seed + 1, 3) - .5) * 1.9 + much - .62
    near = np.zeros(len(k))
    for x, y, z, r in fires: d = c.P - V(x, y, z); d[:, 2] *= np.where(d[:, 2] > 0, .5, 1.2); near = np.maximum(near, step(1.9, .3, np.linalg.norm(d, axis=1) / r))
    k = np.clip(k + near * (.34 + .3 * much), 0, 1); film, core = step(.05, .6, k), step(.48, .95, k); c.col = c.col * (1 - film[:, None] * V(.40, .45, .48)); c.lay(.84 * core, SOOT * (.8 + .7 * cloud(c.P, .6, seed + 2, 2))[:, None]); c.glow = c.glow * (1 - step(.25, .6, k))[:, None]; c.lies -= .75 * film
    pit = specks(c.P, 5.2, .5 * much, seed + 3, (.14, .5)) + .5 * (cloud(c.P, .9, seed + 4, 2) - .5); c.lay(.6 * up * step(.35, .1, pit), BROKEN * .8); c.lay(.8 * up * step(.0, -.16, pit), DARK * 1.2)
def weather(c):
    """Years of rain on what is flat: darker fields, dirt along the rims"""
    flat = (c.N[:, 2] > .8) * (c.P[:, 2] > 7.); k = flat * (.24 * step(.47, .66, cloud(c.P, .085, 61, 3)) + .2 * step(3.4, .2, c.edge + 3.2 * (cloud(c.P, .25, 62, 2) - .5))); c.col = c.col * (1 - k[:, None] * V(.9, 1., 1.06))
class Building(Building):
    """As of the toolbox; every piece has the weather on it, and when the house is hit, the fire. unlit: no window shines by night"""
    unlit = False
    def add(b, sheets, paint=None, at=None, both=False, fine=1.):
        coat = b.painter(paint); much = {'damaged': .48, 'ruin': .6, 'rubble': .52}.get(b.state, 0) * (.45 if getattr(coat, '__qualname__', '').startswith(('rooms_', 'block.<locals>.<lambda>')) and not getattr(coat, '__qualname__', '').startswith('block.<locals>.<lambda>.<locals>') else 1)
        @functools.wraps(coat)
        def skin(c):
            coat(c); weather(c); much and singe(c, getattr(b, 'fires', b.soot), much)
            if b.unlit: c.glow = c.glow * 0
        super().add(sheets, skin, at, both, fine)
    def share(b, sheets, paint, places, **k):
        """When the house is hit, what is alike lies on the picture three times, or the same soot is on every bay"""
        if not b.hurt or len(places) < 5: return super().share(sheets, paint, places, **k)
        for i in range(3): super().share([Sheet(sh.at, sh.normal, sh.flat, sh.tri, sh.edge) for sh in sheets], paint, places[i::3], **k)
asia_parts.Building = Building


# ---------------------------------------------------------------- what is torn: two things of asia_parts.py are mended here, without touching that page while others stand on it
def cover(b, plan, z, high, cuts=(), holes=(), paint=None, edge=None, seed=1, flat=.55):
    """As asia_parts.cover, but the parapet of a torn roof stands a little before the wall below it, as that of a whole one does: in one plane they flicker"""
    if not cuts: return b.roof(plan, z, .9, high, 1., (), holes, paint, edge, seed=seed, fine=flat)
    left = torn_plan(plan, cuts, seed)
    if left is None or len(left) < 3: return
    M = put((0, 0, z)); b.add([panel(M, left, holes), rim(M, left, 1.1)], lambda c: (b.painter(paint)(c), c.lay(.8 * step(.8, .1, c.edge), BROKEN)), fine=flat); out = inset(np.c_[flatly(plan), 0 * flatly(plan)[:, :1]], V(0, 0, 1), -.25, False)[:, :2]
    for path in runs(out, cuts) or []:
        mid = path[len(path) // 2]
        if np.linalg.norm(np.diff(path, axis=0), axis=1).sum() > 4 and min(np.linalg.norm(left - p, axis=1).min() for p in (path[0], path[-1])) < 6: b.walls(path, (z - 1, z + high), 1.25, closed=False, bites=[(*path[k], 2.5, z) for k in (0, -1)], low=z, paint=edge, seed=seed, fine=flat)
asia_parts.cover = cover
def shades(b, blocks, hurt):
    """The bodies that throw the shadow. Each ends below its roof: where the sun is low a body that stands out above puts all of the roof into the shade. A house that is open is hollow: a plate for each piece of its walls and one for what is left of its roof, so that the sun falls in"""
    b.cast = []; most = max(6, 47 / max(1, sum(n in hurt for n in blocks)))                 # so many plates for each open block: all bodies together have a thousand triangles at most
    for n, k in blocks.items():
        q, cuts = flatly(k.plan), hurt.get(n, ()); z0, z1 = k.levels[0], k.levels[-1]; size = np.ptp(q, axis=0); low = z0 - (1 if z0 < 1 else 0)
        if not cuts: c = q.mean(0); b.casts(c + (q - c) * (1 - 1.2 / max(size.min() / 2, 3)), (low, z1 - .5)); continue
        o = Torn(q, k.levels, cuts, k.seed); gap = max(7., o.long.sum() / most)
        for i in range(o.n):
            m = max(1, round(o.long[i] / gap)); w = o.long[i] / m
            for j in range(m):
                h = float(np.median(o.top(i, np.linspace(j * w + .2, (j + 1) * w - .2, 7)))) - .5
                if h < z0 + 2: continue
                p = [o.P[i] + o.d[i] * u + o.inn[i] * v for u, v in ((j * w, .5), ((j + 1) * w, .5), ((j + 1) * w, 1.1), (j * w, 1.1))]; b.cast.append(solid([np.c_[np.array(p), np.full(4, x)] for x in (low, h)], 0))
        left = torn_plan(q, [(x, y, torn_at((x, y, r, least), z1 - .5, z1)) for x, y, r, least in cuts], k.seed, .5)
        if left is not None and len(left) > 2: c = left.mean(0); left = left if len(left) < 20 else left[::2]; b.casts(c + (left - c) * .96, (z1 - 1.3, z1 - .5))
def house(plot, state, blocks, wounds, *a, **k):
    """As asia_parts.house, without the threads that are left of a bay where its wall has gone down to the floor: they would hang in the air; and with the shadows of `shades`"""
    dark = plot in UNLIT; Building.unlit = dark; b, up = asia_parts.house(plot, state, blocks, wounds, *a, **k); Building.unlit = False; b.unlit = dark
    if state != 'rubble': shades(b, blocks, wounds.get(state, {}))
    for p in b.pieces:
        if getattr(p.paint, '__qualname__', '').startswith('block.'):
            for sh in p.sheets: q = sh.at[sh.tri]; wide = np.ptp(q, axis=1); flat = (wide[..., 2] < 1e-6) & (q[..., 1].max(1) < .5); sh.tri = sh.tri[~flat] if flat.any() else sh.tri
            p.sheets = [sh for sh in p.sheets if len(sh.tri)]
    b.pieces = [p for p in b.pieces if p.sheets]; b.fires = b.soot; b.soot = [(*q, r * .6) for *q, r in b.soot]; return b, up


def within(p, plan):
    """As asia_parts.within, also for outlines with inward corners"""
    q = flatly(plan); e = np.roll(q, -1, 0); x, y = p[0], p[1]; k = (q[:, 1] > y) != (e[:, 1] > y); dy = np.where(k, e[:, 1] - q[:, 1], 1.); return bool((k & (x < (e[:, 0] - q[:, 0]) * (y - q[:, 1]) / dy + q[:, 0])).sum() % 2)
asia_parts.within = within
def fallen(b, lots, colour=BROKEN, size=(1.4, 3.6)):
    """As asia_parts.fallen, but what lies there is broken stones and dust and no smooth hill: uneven, with the gaps between the pieces"""
    stones = rubble(colour * .82, (1.9, 1.3), 4)
    for i, (x, y, z, rx, ry, high, n) in enumerate(lots):
        g = np.random.default_rng(i + 3); m, k = 15, 6; a = np.arange(m) * 2 * np.pi / m; far = g.uniform(.78, 1.12, m); rows = []
        for h, q in ((-.6, 1.06), (.04, 1.), (.3, .8), (.58, .58), (.86, .32), (1., .0)): rows.append([(x + math.cos(t) * q * rx * w, y + math.sin(t) * q * ry * w, z + (h * high if h > 0 else h) + (g.uniform(-.16, .16) * high if 0 < q < .9 else 0)) for t, w in zip(a, far)])
        def paint(c, z=z): stones(c); blotch(c, 1.15, .66, .22, 5); c.bare = c.all * .6
        b.add(soft(np.array(rows), True), paint, fine=.8); debris(b, (x, y, z), (rx * 1.1, ry * 1.1), int(n * 1.3), size, plaster(colour), high=high, seed=i + 11)
asia_parts.fallen = fallen
def pierce(b, since, holes, seed=1, fine=2.6):
    """As china_parts.pierce, but what is near a hole is cut small first, so that no long thorns are left"""
    for p in b.pieces[since:]:
        M = p.places[0]
        for sh in p.sheets:
            at, no, flat, tri = np.asarray(sh.at, float), np.asarray(sh.normal, float), np.asarray(sh.flat, float), sh.tri
            for _ in range(3):
                q = (at @ M[:3, :3].T + M[:3, 3])[tri]; long = np.linalg.norm(q - np.roll(q, 1, 1), axis=2).max(1); near = np.any([np.linalg.norm(q - V(*h[:3]), axis=2).min(1) < h[3] * 1.5 for h in holes], 0) & (long > fine)
                if not near.any(): break
                a = tri[near]; n = len(at); m = [(a[:, i], a[:, (i + 1) % 3]) for i in range(3)]; at, no, flat = (np.concatenate([w] + [(w[i] + w[j]) / 2 for i, j in m]) for w in (at, no, flat)); k = len(a); x, y, z = (n + np.arange(k) + i * k for i in range(3)); tri = np.concatenate([tri[~near], np.stack([a[:, 0], x, z], 1), np.stack([x, a[:, 1], y], 1), np.stack([z, y, a[:, 2]], 1), np.stack([x, y, z], 1)])
            sh.at, sh.normal, sh.flat, sh.tri = at, no, flat, tri; mid = (at @ M[:3, :3].T + M[:3, 3])[tri].mean(1); gone = np.zeros(len(tri), bool)
            for *q, r in holes: gone |= np.linalg.norm(mid - V(*q), axis=1) < r * (.8 + .4 * men.noise(mid * 1., .45, seed))
            sh.tri = tri[~gone]
        p.sheets = [sh for sh in p.sheets if len(sh.tri)]
    b.pieces[since:] = [p for p in b.pieces[since:] if p.sheets]


# ---------------------------------------------------------------- paint
def old(base=OLD, below=rgb(150, 118, 98), seed=3, much=.5, top=None):
    """Plaster that is old: stains in two sizes, and patches where it has come off"""
    coat = plaster(base, seed, top, .35)
    def paint(c): coat(c); off = step(.66, .72, cloud(c.P, .16, seed + 9, 3)) * much; c.lay(off, below, .95); c.lay(.5 * step(.62, .66, cloud(c.P, .16, seed + 9, 3)) * (1 - off) * much, base * 1.1); blotch(c, 1.07, .86, .09, seed + 2)
    return paint
def moss(base=MOSS, seed=4, grid_=None, deep=1.):
    """A flat roof on which rain stands: moss in soft fields, a paler way where people walk"""
    def paint(c): concrete(base, grid_, None, seed, .2)(c); c.lay(.55 * deep * step(.45, .62, cloud(c.P, .11, seed + 3, 3)), base * (1.2, 1.16, 1.22)); c.lay(.6 * deep * step(.5, .64, cloud(c.P, .13, seed + 6, 3)), base * .6)
    return paint
def shingled(base=TERRA, pitch=1.8, seed=3):
    """Round tiles in rows, the furrows between them dark, no two alike in tone"""
    def paint(c): c.lay(c.all, base, .75); k = np.stack([np.floor(c.t / pitch + .5), np.floor(c.s / 2.6)], 1); one = np.modf(np.abs(np.sin(k @ V(127.1, 311.7) + seed)) * 437.5453)[0]; blotch(c, 1.1, .84, .11, seed); c.col = c.col * (.66 + .46 * ridges(c.t, pitch) + .26 * (one - .5))[:, None]; joints(c, (2.6, c.s, 0), dark=.24, wide=.34)
    return paint


# ---------------------------------------------------------------- pictures on boards: x to the right, y up, both -1 to 1; out: how much of a point is the picture's
soft_ = lambda d, s=.07: step(s, -s, d)                                  # d: how far outside of a shape
def m_bowl(x, y): r = np.hypot(x, y - .1); body = np.maximum(r - .78, y - .1); foot = np.maximum(np.abs(x) - .3, np.abs(y + .74) - .08); steam = [np.maximum(np.abs(x - a + .1 * np.sin(y * 9)) - .07, np.abs(y - .55) - .3) for a in (-.36, 0, .36)]; return soft_(np.minimum.reduce([body, foot, *steam]))
def m_fish(x, y): body = np.hypot((x + .16) / .74, y / .42) - 1; tail = np.maximum(np.abs(y) - (x - .42) * .95, x - .92); eye = np.hypot(x + .55, y - .1) - .09; return soft_(np.minimum(body * .45, np.maximum(tail, .44 - x))) * (1 - soft_(eye, .05)) * (1 - soft_(np.abs(np.hypot(x + .95, y) - .66) - .04, .04) * (body < -.1))
def m_fan(x, y): r, a = np.hypot(x, y + .75), np.arctan2(x, y + .75); return soft_(np.maximum(r - 1.45, np.abs(a) - 1.) * .6) * (1 - .75 * soft_(.5 - r, .05) * step(.5, .8, ridges(a, .25)) * (r > .55))
def m_flower(x, y): r, a = np.hypot(x, y), np.arctan2(y, x); return soft_(r - .5 - .36 * np.cos(5 * a)) * (1 - soft_(np.abs(r - .24) - .06, .04))
def m_lamp(x, y): body = np.hypot(x / .68, (y - .05) / .56) - 1; rim_ = np.maximum(np.abs(x) - .3, np.abs(np.abs(y - .05) - .62) - .07); tail = np.maximum(np.abs(x) - .06, np.abs(y + .82) - .16); return soft_(np.minimum.reduce([body * .5, rim_, tail])) * (1 - .8 * (body < -.05) * step(.16, .1, np.abs(np.abs(x) / np.sqrt(np.maximum(1 - ((y - .05) / .56) ** 2, .04)) - .36) * 1.8))
def m_pot(x, y): body = np.hypot(x / .6, (y + .12) / .56) - 1; spout = np.maximum(np.abs(y - .06 - (x - .6) * 1.1) - .1, np.abs(x - .74) - .2); ear = np.abs(np.hypot(x + .62, y + .02) - .3) - .07; lid = np.hypot(x, y - .56) - .11; return soft_(np.minimum.reduce([body * .5, spout, np.maximum(ear, x + .5), lid]))
def m_leaf(x, y): u, v = (x + y) * .71, (y - x) * .71; lens = np.maximum(np.hypot(u, v - .5) - .98, np.hypot(u, v + .5) - .98); return soft_(lens) * (1 - .8 * soft_(np.abs(v) - .04, .04))
def m_wave(x, y): return soft_(np.minimum.reduce([np.abs(y - k - .13 * np.sin(x * 4.2 + k * 2)) - .1 for k in (-.52, 0, .52)]))
def m_shoe(x, y): sole = np.maximum(np.abs(x) - .84, np.abs(y + .5) - .08); foot = np.maximum(np.hypot((x - .1) / .74, (y + .42) / .5) - 1, -.42 - y); leg = np.maximum(np.abs(x + .44) - .26, np.abs(y - .14) - .55); return soft_(np.minimum.reduce([sole, foot * .5, leg]))
def m_ring(x, y): r = np.hypot(x, y); return soft_(np.minimum(np.abs(r - .68) - .12, r - .28))
def m_sun(x, y): r, a = np.hypot(x, y), np.arctan2(y, x); return soft_(np.minimum(r - .36, np.maximum(np.abs((a / (np.pi / 4) + .5) % 1 - .5) * np.pi / 4 * r - .075, np.abs(r - .72) - .2)))
def m_burst(x, y):
    """A rocket of a feast that opens: rays of points"""
    r, a = np.hypot(x, y), np.arctan2(y, x); k = np.abs((a / (np.pi / 6) + .5) % 1 - .5) * np.pi / 6 * r; return soft_(np.minimum.reduce([r - .12, np.maximum(k - .045 - .05 * r, np.abs(r - .5) - .26), np.hypot(k, r - .92) - .09]), .05)
def m_glass(x, y):
    """A glass on a thin stem"""
    bowl = np.maximum(np.abs(x) - (y + .02) * .92, y - .74); hollow = np.maximum(np.abs(x) - (y - .2) * .86, y - .9); stem = np.maximum(np.abs(x) - .05, np.abs(y + .4) - .42); foot = np.maximum(np.abs(x) - .36, np.abs(y + .82) - .06); straw = np.maximum(np.abs(x - .3 - (y - .5) * .5) - .05, np.abs(y - .68) - .3); return soft_(np.minimum.reduce([np.maximum(bowl, -hollow - .1) * .8, stem, foot, straw]), .05)
def m_car(x, y): body = np.maximum(np.abs(x) - .9, np.abs(y + .12) - .2); cab = np.maximum(np.abs(x + .05) - .62 + (y - .1) * .55, np.abs(y - .22) - .24); wheel = np.minimum(*(np.hypot(x - k, y + .34) - .2 for k in (-.52, .52))); return np.maximum(soft_(np.minimum(body, cab)) * (1 - soft_(np.minimum(*(np.hypot(x - k, y + .34) - .27 for k in (-.52, .52))))), soft_(wheel))
def m_drop(x, y): r = np.hypot(x, y + .25); return soft_(np.minimum(r - .5, np.maximum(np.abs(x) * 1. + y * .48 - .4, -y - .1))) * (1 - .8 * soft_(np.abs(np.hypot(x - .02, y + .25) - .32) - .05, .04) * (x < -.02) * (y < -.2))
def m_bolt(x, y): return soft_(np.minimum(np.maximum.reduce([np.abs(x - .1 - y * .45) - .24, -y - .12, y - .85]), np.maximum.reduce([np.abs(x + .1 - y * .45) - .24 * np.clip((y + .9) / 1., 0, 1), y - .12, -.9 - y])))
MARKS = dict(bowl=m_bowl, fish=m_fish, fan=m_fan, flower=m_flower, lamp=m_lamp, pot=m_pot, leaf=m_leaf, wave=m_wave, shoe=m_shoe, ring=m_ring, sun=m_sun, burst=m_burst, glass=m_glass, car=m_car, drop=m_drop, bolt=m_bolt)
def signboard(c, u, v, w, h, ground, ink, marks, edge=None, shine=.6, on=None, seed=3, frame=.35, back=.12):
    """Painted on a field of w by h: a coloured board with a rim and pictures on it, side by side or one above the other. shine: how bright it is by night; back: how much of that its ground has."""
    on = field(u, v, 0, w, 0, h) if on is None else on; n = len(marks); tall = h > w; a, size = (w, h / n) if tall else (w / n, h); k = np.clip(np.floor((h - v) / size if tall else u / a), 0, n - 1).astype(int); r = min(a, size) / 2 * .8; cx, cy = (w / 2, h - (k + .5) * size) if tall else ((k + .5) * a, h / 2)
    x, y = (u - cx) / r, (v - cy) / r; pic = np.zeros(len(u)); inks = [ink] if np.ndim(ink) == 1 else ink; hue = np.broadcast_to(np.array(inks, float)[k % len(inks)], c.col.shape)
    for i, m in enumerate(marks): q = k == i; pic[q] = MARKS[m](x[q], y[q])
    c.lay(on, ground, .7); c.lay(.35 * on * step(.6, .1, v / h), ground * .75); pic = pic * on * (np.maximum(np.abs(x), np.abs(y)) < 1.05); c.col = mix(c.col, hue, pic); rim_ = on * step(frame, frame * .7, np.minimum(np.minimum(u, w - u), np.minimum(v, h - v))); c.lay(rim_, edge if edge is not None else np.minimum(ground * 1.5, .84))
    c.lies = c.lies - on; c.glow = c.glow + mix(np.broadcast_to(ground, hue.shape) * back, np.minimum(hue * 1.35 + .04, 1), pic) * (shine * on)[:, None]


# ---------------------------------------------------------------- boards that stand free: M has X along the board, Y up, Z out of it
def board(b, M, w, h, ground, ink, marks, thick=.6, both_=True, **k):
    """back: what one sees of it from behind, if it has no picture there"""
    def paint(c): c.lay(c.all, STEELY * .8, .7); f = (c.LN[:, 2] > .5) | (both_ & (c.LN[:, 2] < -.5)); signboard(c, c.a, c.b, w, h, ground, ink, marks, on=f * 1., **k)
    b.add(slabby((0, w), (0, h), (-thick, 0)), paint, M, fine=1.1)
STEELY = rgb(110, 114, 112)
facing = lambda x, y, z, degrees: put((x, y, z), turned(('x', 90), ('z', 90 + degrees)))                                      # a board that looks towards so many degrees: 0 is +X, 90 is +Y; x, y, z: its lower corner on the left of whoever looks at it
def hanging(b, x, y, z, out, high, ground, ink, marks, deep=5., gap=.5, off=.6, **k):
    """A tall board that stands out from a wall, held by two arms. out: where the wall looks, in degrees"""
    d = V(math.cos(math.radians(out)), math.sin(math.radians(out)), 0); a = V(x, y, z) + d * off; board(b, facing(*a, out - 90) @ put((0, 0, .3)), deep, high, ground, ink, marks, **k); b.share(slabby((-.6, off + .3), (-.15, .15), (-.15, .15)), STEELY * .7, [put(V(x, y, z + h), turned(('z', out))) for h in (high * .15, high * .85)], fine=.5)
def gantry(b, x, y, z, out, wide, high, lift, ground, ink, marks, legs=3, deep=4., lean=True, **k):
    """A board on a roof, its middle at x, y, `lift` above it, on a frame of iron that reaches back"""
    d, s = (V(math.cos(math.radians(a)), math.sin(math.radians(a)), 0) for a in (out, out + 90)); p = V(x, y, z); board(b, facing(*(p - s * wide / 2 + (0, 0, lift)), out) , wide, high, ground, ink, marks, **k); bars = []
    for t in np.linspace(-.5, .5, legs) * (wide - 1.4): q = p + s * t - d * .9; bars += [(q - (0, 0, .4), q + (0, 0, lift + high * .9))] + ([(q - d * deep - (0, 0, .4), q + (0, 0, lift + high * .7))] if lean else [])
    b.rods(bars, .22, STEELY * .62, 4)


# ---------------------------------------------------------------- what stands on roofs
def coolers(b, at, n=3, size=2.6, turn=0, high=2.6, colour=rgb(170, 160, 132)):
    """A long box with n round fans on its front and as many above"""
    x, y, z = at; l = n * size
    def paint(c):
        c.lay(c.all, colour, .7); blotch(c, 1.06, .88, .4, 4); up, f = c.LN[:, 2] > .5, np.abs(c.LN[:, 1]) > .5; a = (c.a + l / 2) % size - size / 2; r = np.hypot(a, np.where(up, c.b, c.c - high / 2)) / (size * .5); on = (up | f) * step(.84, .76, r); c.lay(on, DARK * 1.1); c.lay(on * step(.24, .18, r), colour * .9); c.lay(.7 * on * step(.1, .05, np.abs(r - .52)), colour * .8); c.lay(.5 * step(.2, .08, np.abs(a) - size / 2 + .2) * (up | f), DARK * 1.6); c.lies -= .5 * on
    b.add(slabby((-l / 2, l / 2), (-size * .48, size * .48), (-.4, high)), paint, put((x, y, z), turned(('z', turn))), fine=1.1)
def duct(b, a, e, wide=2., high=2., colour=rgb(134, 138, 136)):
    """A sheet duct on a roof from a to e, its end cut off aslant"""
    a, e = V(*a), V(*e); long = np.linalg.norm(e - a); ring = lambda x, h: [(x, -wide / 2, -.3), (x, wide / 2, -.3), (x, wide / 2, h), (x, -wide / 2, h)]; b.add(solid([ring(-.4, high), ring(long - high * .8, high), ring(long, .1)], 0), lambda c: (c.lay(c.all, colour, .5), blotch(c, 1.1, .84, .3, 5), joints(c, (2.4, c.a, 0), dark=.3, wide=.2)), along(a, e), fine=.6)
def turbine(b, at, r=1.9):
    """A round vent of bent blades that the wind turns"""
    a = np.linspace(-.9, 1.5, 6); b.round([(-.4, r * .55), (1.1, r * .55)] + [(1.1 + r * (.78 + math.sin(t) * .85), r * max(math.cos(t), .05)) for t in a], put(at, UP), lambda c: (c.lay(c.all, rgb(150, 152, 148), .45), c.lay((c.a > 1.2) * .75 * step(.35, .75, ridges(np.arctan2(c.c, c.b), np.pi / 6)), DARK * 1.3)), 12, w=0, fine=1.)
def comb(b, at, high, long=9., turn=0, teeth=7, wide=4.6):
    """An aerial for far stations: a long arm with many bars across it, on a mast"""
    x, y, z = at; d = V(math.cos(math.radians(turn)), math.sin(math.radians(turn)), 0); s = V(-d[1], d[0], 0); top = V(x, y, z + high); grey = rgb(92, 96, 96); b.rods([((x, y, z - .3), top + (0, 0, .5)), (top - d * long * .5, top + d * long * .5)], .24, grey, 4); b.rods([(top + d * long * t - s * wide * (.34 + .16 * k), top + d * long * t + s * wide * (.34 + .16 * k)) for k, t in zip(np.linspace(0, 1, teeth), np.linspace(-.48, .48, teeth))], .15, grey * 1.1, 3)
def crate_vent(b, x, y, z, high, colour=RUSTY):
    """A box of sheet with slats"""
    b.vent(((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, z), (x[1] - x[0], y[1] - y[0], high), paint=metal(colour, 4, .3), fine=.8)
def escape(b, side, z, flights, deep=3.2, rail=3., colour=rgb(66, 68, 68)):
    """Iron stairs along a wall. side: (x0, x1, y), the wall looks to -Y. z: heights of the landings, the last one under the roof. flights: for each step from one landing to the next, True: up to the right"""
    x0, x1, y = side; iron = lambda c: (c.lay(c.all, colour, .6), blotch(c, 1.1, .8, .4, 3)); grate = lambda c: (iron(c), c.lay(.45 * step(.5, .8, ridges(c.x, .9)) * (np.abs(c.N[:, 2]) > .5), colour * 1.5), c.lies.__isub__(.6)); wide = x1 - x0; rods = []
    for h in z: b.add(slabby((x0, x1), (y - deep, y), (h - .35, h)), grate, fine=.6); rods += [((x, y - deep + .15, h), (x, y - deep + .15, h + rail)) for x in np.linspace(x0 + .2, x1 - .2, 5)] + [((x0 + .2, y - deep + .15, h + k), (x1 - .2, y - deep + .15, h + k)) for k in (rail, rail * .5)]
    for (h0, h1), right in zip(zip([0, *z], z), flights):
        a, e = (x0 + 2.4, x1 - 2.4) if right else (x1 - 2.4, x0 + 2.4); M = along((a, y - deep * .5, h0), (e, y - deep * .5, h1)); long = math.dist((a, h0), (e, h1)); b.add(slabby((0, long), (-.95, .95), (-.3, .1)), lambda c: (iron(c), c.lay(.6 * step(.4, .7, ridges(c.a, 1.3)) * (c.LN[:, 2] > .5), DARK), c.lies.__isub__(.6)), M, fine=.7); rods += [((a, y - deep * .5 - .9, h0 + 2.6), (e, y - deep * .5 - .9, h1 + 2.6))]
    b.rods(rods, .17, colour * 1.1, 3)


# ---------------------------------------------------------------- roofs
def skirt(b, x, y, inner, z, high, over=2., lift=1., paint=None, beam=None, holes=(), eave=.8):
    """A roof that goes round a house between two storeys: from the eaves of the rectangle x, y at the height z up to the rectangle `inner` (x, y), `high` above them. holes: (x, y, z, radius) where it is torn"""
    since = len(b.pieces); o = [(x[0] - over, y[0] - over), (x[1] + over, y[0] - over), (x[1] + over, y[1] + over), (x[0] - over, y[1] + over)]; i = [(inner[0][0], inner[1][0]), (inner[0][1], inner[1][0]), (inner[0][1], inner[1][1]), (inner[0][0], inner[1][1])]; coat = b.painter(paint or shingled()); edge = beam if beam is not None else RED * .7; s = np.linspace(0, 1, 11)[None, :, None]; rows = np.linspace(0, 1, 5)[:, None, None]
    for k in range(4):
        a, e, p, q = (V(*t[j % 4]) for t, j in ((o, k), (o, k + 1), (i, k), (i, k + 1))); low, top = a + (e - a) * s, p + (q - p) * s; net = low + (top - low) * rows; h = z + high * rows ** 1.35 + lift * np.abs(2 * s - 1) ** 3 * (1 - rows) ** 2; net = np.concatenate([net, np.broadcast_to(h, net.shape[:2] + (1,))], -1); d = unit(e - a); long = np.linalg.norm(net[0, 5] - net[-1, 5])
        def skin(c, d=d, a=a, long=long): c.t, c.s = (np.c_[c.x, c.y] - a) @ d, c.z * long / high; coat(c)
        b.add(sheet_up(net), skin, fine=.65); line = net[0]; out = V(d[1], -d[0], 0); b.add([grid(np.stack([line + (0, 0, .1), line - (0, 0, eave)]), np.broadcast_to(out, (2, 11, 3)))], edge, fine=.6); b.tube(net[:, -1] + (0, 0, .2), .42, coat, 5)
    holes and pierce(b, since, holes)


def slopes(b, x, y, z, high, over=1.6, past=1.6, paint=None, holes=(), ends=None, sag=(), soffit=True):
    """Two slopes with the ridge along X over the rectangle x, y, its eaves at z. holes: (x, y, z, radius) where it is torn; sag: (x, width, how deep) where it has come down. ends: paint of the walls below it at both ends, None: open"""
    since = len(b.pieces); mid, half = sum(y) / 2, (y[1] - y[0]) / 2 + over; xs = np.linspace(x[0] - past, x[1] + past, max(3, round((x[1] - x[0]) / 4))); drop = -sum([d * np.exp(-((xs - a) / w) ** 2) for a, w, d in sag]) + 0 * xs; coat = b.painter(paint or shingled()); k = math.hypot(high, half) / half; low = z - over * high / (half - over)
    for s in (-1, 1):
        net = np.array([np.stack([xs, np.full(len(xs), mid + s * half * (1 - q)), low + (z + high - low) * q + drop], -1) for q in (0, .35, .7, 1)]); n = unit(V(0, s * (z + high - low), half)); b.add([grid(net, np.broadcast_to(n, net.shape))], lambda c: (setattr(c, 't', c.x), setattr(c, 's', np.abs(c.y - mid) * k), coat(c)), fine=.75); e = net[0]; b.add([grid(np.stack([e + (0, 0, .05), e - (0, 0, .7)]), np.broadcast_to(V(0, s, 0.), (2, len(xs), 3)))], TERRA * .6, fine=.5)
        if soffit: b.add([grid(net - (0, 0, .7), np.broadcast_to(-n, net.shape))], WOOD * .55, fine=.3)
    b.tube(np.stack([xs, 0 * xs + mid, z + high + drop + .15], -1), .55, coat, 5, fine=.6); holes and pierce(b, since, holes)
    if ends is not None:
        for e, d, s in ((x[0], drop[0], -1), (x[1], drop[-1], 1)):
            if not any(math.hypot(e - h[0], mid - h[1]) < h[3] for h in holes): b.add([Sheet(np.array([(e, y[0], z - .2 + d), (e, y[1], z - .2 + d), (e, mid, z + high - .3 + d)], float), np.broadcast_to(V(s, 0, 0.), (3, 3)), np.array([(y[0], 0), (y[1], 0), (mid, high)], float), np.array([(0, 1, 2)]))], ends, fine=.6)


# ---------------------------------------------------------------- on a bay
def tall(base, leaf=DEEP, lit=False, w=3.2, low=2., high=1.6, shut=False, seed=3, n=1, coat=None, across=3):
    """A tall window with two leaves of wood beside it, or, `shut`, closed by them"""
    def f(c, u, v, wide, h):
        (coat or old(base, seed=seed))(c)
        for a in [wide * (i + .5) / n for i in range(n)]:
            if shut: leaves(c, u, v, a - w / 2, a + w / 2, low, h - high, leaf); c.lay(field(u, v, a - w / 2 - .6, a + w / 2 + .6, low - .8, low - .35), base * 1.1)
            else: pane(c, u, v, a - w / 2, a + w / 2, low, h - high, 2, lit, FROSTED * .9, across=across, colour=EVENING); [leaves(c, u, v, *sorted((a + s * (w / 2 + .35), a + s * (w + .1))), low, h - high, leaf) for s in (-1, 1)]
    return f
def leaves(c, u, v, u0, u1, v0, v1, colour):
    on = field(u, v, u0, u1, v0, v1); c.lay(.5 * field(u, v, u0 - .3, u1 + .4, v0 - .5, v1, .2), DARK); c.lay(on, colour * (.9 + .2 * ridges(v, .8))[:, None], .8); c.lay(on * step(.16, .08, np.abs(u - (u0 + u1) / 2)) * (u1 - u0 > 2.4), colour * .5); c.lay(on * step(.3, .15, np.minimum(np.minimum(u - u0, u1 - u), np.minimum(v - v0, v1 - v))) * .6, colour * 1.25)
def panes(base, n, w, low, high, bars=1, lit=(), frame=FROSTED, curtain=None, coat=None, across=1, seed=3, band_=None, deep=.0, glass=GLASS_):
    """n windows of the width w side by side in one bay. lit: which of them shine by night"""
    def f(c, u, v, wide, h):
        (coat or old(base, seed=seed, much=.25))(c)
        if band_ is not None: c.lay(band(h - .8, h + 1, v, .1), band_)
        for i in range(n): a = wide * (i + .5) / n; pane(c, u, v, a - w / 2, a + w / 2, low, h - high, bars, i in lit, frame, curtain if curtain is None or (i + seed) % 2 else None, glass, across, EVENING)
    return f
def plain(base, seed=3, much=.5, below=rgb(150, 118, 98), band_=None): return lambda c, u, v, w, h: (old(base, below, seed, much)(c), c.lay(band(h - .8, h + 1, v, .1), band_) if band_ is not None else None)


# ---------------------------------------------------------------- the old way of building
def balustrade(b, a, e, z, high=2.8, colour=rgb(58, 92, 72), thick=.5, bay=3.2):
    """A railing of crossed bars from a to e (x, y), painted on a thin wall"""
    M = along((*a, z), (*e, z)); long = math.dist(a, e)
    def skin(c):
        v = c.c; c.lay(c.all, colour, .7); k = max(1, round(long / bay)); u = (c.a / long * k % 1) * long / k; w = long / k; d = np.minimum(np.abs(v - .5 - (high - 1) * u / w), np.abs(v - .5 - (high - 1) * (1 - u / w))) ; gap = step(.22, .36, d) * step(.25, .4, np.minimum(u, w - u)) * band(.55, high - .55, v, .1) * (np.abs(c.LN[:, 2]) < .5); c.lay(gap * .9, DARK * 1.3); c.lay(step(high - .4, high - .25, v), colour * 1.25)
    b.add(slabby((0, long), (-thick / 2, thick / 2), (0, high)), skin, M, fine=.9)
def horns(b, x, y, z, out=1.6, up=1.8, colour=rgb(92, 112, 76)):
    """The tips of a curved roof, turned up at its corners"""
    for sx, cx in zip((-1, 1), x):
        for sy, cy in zip((-1, 1), y): p = V(cx, cy, z); d = unit(V(sx, sy, 0)); b.tube([p - d * 1.8 + (0, 0, .3), p + d * out * .4 + (0, 0, .5), p + d * out + (0, 0, up)], [.6, .5, .22], colour, 5, fine=.6)
def posts(b, at, z0, z1, r=.9, paint=None): b.share(lathe([(0, r * 1.5), (.7, r * 1.5), (.9, r), (z1 - z0, r * .92), (z1 - z0, 0)], 8, 0), paint if paint is not None else lacquer(RED * .9), [put((x, y, z0), UP) for x, y in at], fine=.7)
