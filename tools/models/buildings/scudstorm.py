# The GLA's SCUD storm: nine old missiles that lie round a tank of poison like the rays of a star, each on its ramp over a pit, in a yard with walls of clay on three sides. Before they fly they rise upright one and all; then the ramps go down into the pits, lids close over them, and come up with new ones.
# States: whole, damaged, ruin; and `reload`, `damaged_reload`, `ruin_reload`, the same while new missiles come up, for which the game has a model of its own with other names.
from buildings.scud_parts import *

REPLACES = {'whole': ['ubscudstrm', 'ubscudstrm_a1', 'ubscudstrm_a1s', 'ubscudstrm_a1ns', 'ubscudstrm_a2', 'ubscudstrm_a2s', 'ubscudstrm_a2ns'], 'damaged': ['ubscudstrm_d', 'ubscudstrm_da1', 'ubscudstrm_da1n', 'ubscudstrm_da2', 'ubscudstrm_da2n'], 'ruin': ['ubscudstrm_e', 'ubscudstrm_ea1', 'ubscudstrm_ea1n', 'ubscudstrm_ea2', 'ubscudstrm_ea2n'],
            'reload': ['ubscudstrm_a3', 'ubscudstrm_a3s', 'ubscudstrm_a3ns'], 'damaged_reload': ['ubscudstrm_da3', 'ubscudstrm_da3n'], 'ruin_reload': ['ubscudstrm_ea3', 'ubscudstrm_ea3n']}
# The pits, by the number of their ramp: number of the missile, where its tail lies, whither it points in degrees, and on which side its lid waits in the earth (1: to its left)
PITS = {1: (1, 1.1, -22.3, -88.5, 1), 2: (5, -12, -21.8, -116, 1), 3: (2, -23.6, -5.8, -173, 1), 4: (7, -22.6, 7.3, 164, 1), 5: (8, -13.5, 18.8, 124, 1), 6: (6, 15.5, 17.6, 56, -1), 7: (3, 25.1, 7.2, 16, -1), 8: (9, 24.4, -11, -30.5, -1), 9: (4, 16.4, -20.2, -46.8, -1)}
AT = {k: put((x, y, 0), about('z', turn)) for k, (_, x, y, turn, _) in PITS.items()}
AXIS, LONG, THICK = 5.9, 38.7, 2.35                                      # of a missile: how high it lies, its length, half its width
PIT = rgb(26, 21, 15)
YARD = .85                                                               # how high its plate lies, as the original's: no map is quite level, and what lay half as high went under the ground at one corner
SHELL, BAND, WHITE, GREEN = rgb(216, 220, 200), rgb(108, 112, 80), rgb(240, 240, 226), rgb(92, 104, 58)
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def missiles(b, name):
    """All of one is one part: the game hides it when it has flown."""
    missile(b, [f'{name}0{n}' for n, *_ in PITS.values()], [AT[k] @ put((0, 0, AXIS)) for k in PITS])
def missile(b, parts, M):
    """The body in its dull paint, the nose and three fins in the army's colour; one for each of `parts`, its axis along X from the tail on. What flies (scudstorm_missile.py) is the same, or it turned into another one the moment it lifted off."""
    r = THICK
    def shell(c):
        x = c.a; old = cloud(c.L * V(.4, 1, 1), .35, 4, 3); turn = np.arctan2(c.b, c.c); c.lay(c.all, SHELL, .6); c.lay(band(-1, 6.6, x, .1) + .7 * band(21.6, 24.2, x, .1), BAND); c.lay(band(29.9, 30.6, x, .08), WHITE)
        # Plates, some of them of another tone, with narrow seams; grime that has run down both sides, and rust
        at = (3.2, 7.8, 12.4, 16.8, 21.6, 24.2, 27.4); i = np.digitize(x, at); j = np.floor((turn + .9 * (i % 2)) / 1.57); who = chances(5, i, j); c.col = mix(c.col, np.broadcast_to(BAND * 1.15, c.col.shape), .5 * step(.84, .88, who)) * (.90 + .2 * who)[:, None]; ring = np.min([np.abs(x - q) for q in at + (29.9,)], 0); along_ = np.abs(((turn + .9 * (i % 2)) / 1.57 + .5) % 1 - .5) * 1.57 * r
        c.col = c.col * (1 - .5 * np.exp(-(ring / .17) ** 2) - .36 * np.exp(-(along_ / .15) ** 2) * (x < 30.5))[:, None]; c.col = c.col * (1 + .36 * (old - .5))[:, None]; c.lay(.36 * step(.58, .76, old), rgb(138, 128, 96)); c.lay(.25 * step(.1, -.8, c.LN[:, 2]), rgb(96, 92, 62)); c.col = c.col * (1 + .32 * step(-.1, -.8, c.LN[:, 2]))[:, None]; c.lies -= .95 - .5 * step(.5, .6, cloud(c.L, .3, 22, 2)); c.lay(.6 * step(.66, .76, cloud(c.L, .55, 9, 3)), RUSTY * .9)
        c.lay(step(r - .5, r - .7, np.hypot(c.b, c.c)) * (x < .5), DARK * .7); c.lay(band(6.6, 7.9, x, .06), ARMY, team=True)
    each(b, lathe([(.9, 0), (.1, 1.45), (0, r * .92), (.5, r), (30.6, r)], 14, .1), shell, parts, M, 1.3)
    each(b, lathe([(30.6, r), (33.2, r * .86), (36.2, r * .5), (LONG, 0)], 14, .1), army, parts, M, 1.2)
    fin = [(.1, r - .5), (7.2, r - .5), (5.2, 5.5), (-.1, 5.6)]
    each(b, solid([np.c_[[p[0] for p in fin], np.full(4, y), [p[1] for p in fin]] for y in (-.2, .2)], .12), army, parts * 3, [m @ put(turn=about('x', t)) for t in (0, 112, -112) for m in M], 1.1)

def ramps(b):
    """Two beams of rusty steel with ties and saddles, a plate behind against the fire, two legs; and below it, over the pit, the rails on which it comes up."""
    M = list(AT.values()); steel = metal(rgb(112, 84, 60), 5, .5)
    # A thin lattice of iron that is nearly black: when it stands upright the pale missile has to shine through its crosses
    def beam(c): metal(rgb(66, 50, 38), 5, .4)(c); c.lies -= .5
    q = []
    for y in (-1.78, 1.78): q += solid([[(x, y + s * .27, z) for s, z in ((-1, 2.45), (1, 2.45), (1, 3.35), (-1, 3.35))] for x in (-1.2, 32.6)], .09)
    for x in (.6, 8.4, 16.2, 24, 31.8): q += solid([[(x + s * .3, y, z) for s, z in ((-1, 2.5), (1, 2.5), (1, 3.2), (-1, 3.2))] for y in (-1.6, 1.6)], 0)
    for i in range(8):                                                   # crosswise irons between them, seen from both sides
        for e in (1, -1):
            a, z = V(.6 + 3.9 * i, -1.55 * e, 2.95), V(4.5 + 3.9 * i, 1.55 * e, 2.95); w = unit(V(-(z - a)[1], (z - a)[0], 0)) * .19; flat_ = np.array([a - w, z - w, z + w, a + w]); q += [face(flat_ + up_ * .05 * e, up_), face(flat_[::-1] + up_ * .05 * e, -up_)]
    each(b, q, beam, [f'RACK0{k}' for k in PITS], M, .7, alike=True)
    saddle = [s_ for x in (9.5, 27) for s_ in solid([[(x + s * .55, y * 2.3, 3.3 + h) for y, h in ((-1, 1.5), (-.84, 1.5), (-.55, .5), (.55, .5), (.84, 1.5), (1, 1.5), (1, 0), (-1, 0))] for s in (-1, 1)], 0)]; each(b, saddle, metal(GREEN), [f'RACK0{k}' for k in PITS], M, .8, alike=True)
    def blast(c): metal(GREEN, 4, .4)(c); old = step(.62, .5, cloud(c.L, .5, 8, 3)); warning(c, .8 * old * step(.5, .8, c.LN[:, 2]) * band(-.95, .95, c.a, .05), 1.5)
    each(b, solid([[(x, y, z) for y, z in ((-5.1, -1.2), (5.1, -1.2), (5.1, 1.2), (-5.1, 1.2))] for x in (-1.2, 1.2)], .2), blast, [f'RACK0{k}' for k in PITS], [m @ put((-1.2, 0, 2.65), about('y', -45)) for m in M], 1., alike=True)
    each(b, lathe([(0, .85), (7, .85), (7, .55), (16.4, .55)], 7, .1), lambda c: (metal(IRON * 1.5)(c), c.lay(c.a < 7, GREEN)), [f'PISTON0{k}' for k in PITS] * 2, [m @ put((8.3, s * 3.3, 3.6), about('y', 90)) for s in (1, -1) for m in M], .6, alike=True)
    rail = []
    for y in (-2.1, 2.1): rail += solid([[(x, y + s * .3, z) for s, z in ((-1, 1.4), (1, 1.4), (1, 2.2), (-1, 2.2))] for x in (-2.4, 35.4)], .08)
    rail += [face(np.array([(x - .5, -2.9, 1.5), (x + .5, -2.9, 1.5), (x + .5, 2.9, 1.5), (x - .5, 2.9, 1.5)]), up_) for x in np.arange(0, 35, 3.8)]
    each(b, rail, steel, [f'TRACK0{k}' for k in PITS], M, .5, alike=True)
    # The lids stand on edge in the earth beside the pits. What looks up when they are shut, looks away from the pit here
    def lid(c):
        """A hatch of steel: a frame and a large cross of bars on it, rust along them, and black all round, where it does not quite close"""
        u, v = c.a, c.b; f = np.minimum(20.9 - np.abs(u), 5.15 - np.abs(v)); n = cloud(c.L, .35, 6, 3); i = np.floor(u / 6.97 + .5); c.lay(c.all, rgb(112, 104, 74), .7); c.col = c.col * ((.86 + .28 * chances(7, i)) * (1 + .55 * (cloud(c.L * V(.5, 1, 1), .8, 16, 3) - .5)) * (1 - .5 * np.exp(-((np.abs((u / 6.97) % 1 - .5) * 6.97) / .16) ** 2)))[:, None]
        cross = np.minimum(np.abs(v - .212 * u), np.abs(v + .212 * u)) * .978; bar = np.minimum(cross - .44, np.minimum(np.abs(f - 1.25) - .42, np.hypot(u, v) - 1.15)); bar = np.where(f < .8, 9., bar); c.lay(.65 * step(1.5, .2, bar + 2.2 * (n - .42)), RUSTY * .78); c.col = c.col * (1 - .62 * np.exp(-((bar - .2) / .2) ** 2))[:, None]; on = step(.05, -.05, bar)
        c.lay(on, rgb(178, 164, 126)); c.lay(.55 * on * step(.52, .66, cloud(c.L, .6, 26, 3)), RUSTY); c.col = c.col * (1 + .2 * on * step(-.15, -.3, bar) - .55 * on * np.exp(-(np.hypot((u + 1.5) % 3 - 1.5, bar + .3) / .2) ** 2))[:, None]; c.lay(step(.62, .5, f), DARK * .25); c.lies -= .45 + .4 * on + step(.62, .5, f)
    places = [AT[k] @ put((17.85, side * 5.2, -7.15), np.array([(1, 0, 0), (0, 0, side), (0, -side, 0)], float).T) for k, (*_, side) in PITS.items()]
    buried(b, solid([box_(20.9, 5.15, z) for z in (-.25, .25)], .12), lid, [f'DOOR0{k}' for k in PITS], places, .9)
    for x in (-12.6, 12.6): buried(b, soft(men.pipe([(x, -1.5, -.2), (x, -1.4, -.95), (x, 1.4, -.95), (x, 1.5, -.2)], [.2] * 4, 4, up=(1, .01, .02), close=(False, False)), True), lambda c: (c.lay(c.all, rgb(168, 156, 124), .6), np.subtract(c.lies, 1, out=c.lies)), [f'DOOR0{k}' for k in PITS], places, .6)
box_ = lambda x, y, z: [(x, y, z), (-x, y, z), (-x, -y, z), (x, -y, z)]


# ---------------------------------------------------------------- the yard
GRATE, LID = (-46.5, -44, 11, 9.6), (57.6, -52.6, 4.9)                      # where steam rises out of the ground: a grate (middle, half its sides) and a round lid (middle, radius)
def pits(c):
    """How deep in a pit each place of the ground is (1: in the black), and how far from the next one"""
    deep, far = np.zeros(len(c.x)), np.full(len(c.x), 99.)
    for k, M in AT.items(): q = (c.P - M[:3, 3]) @ M[:3, :2]; e = np.maximum(np.abs(q[:, 0] - 17.9) - 19.4, np.abs(q[:, 1]) - 4.1); deep = np.maximum(deep, step(.08, -.08, e)); far = np.minimum(far, np.maximum(e, 0))
    return deep, far
def ground(c, hurt=False):
    """Trodden earth with gravel, flat stones where people go, everything black and green where the missiles are filled; the pits are as dark as they are deep."""
    r = np.hypot(c.x, c.y); n = cloud(c.P, .11, 5, 3); c.lay(c.all, rgb(128, 112, 82), .95); blotch(c, 1.13, .84, .055, 4); joint, who = cells(c, 1.9, 23, .3); c.col = c.col * (1 + .28 * (cloud(c.P, .7, 9, 2) - .5) + .5 * (cloud(c.P, 1.7, 19, 2) - .5) + .34 * (who - .5) - .22 * joint)[:, None]
    paved(c, step(-2, 14, c.y + 26 * (cloud(c.P, .04, 12, 2) - .5)), (7.5, 4.6), rgb(142, 126, 95), left=.72); edge = np.minimum(np.minimum(c.x + 66, 67 - c.x), np.minimum(c.y + 62, 54 - c.y)); c.lay(.6 * step(7, 1, edge + 6 * (n - .5)), rgb(166, 150, 118))
    deep, far = pits(c); c.lay(.72 * step(6.5, .5, far + 6 * (n - .5)) * (1 - deep), rgb(46, 40, 30)); c.lay(.6 * step(34, 15, r + 16 * (n - .5)), rgb(58, 60, 36)); wet = step(.60, .66, cloud(c.P, .16, 15, 2)) * step(30, 18, r); c.lay(.4 * wet, rgb(112, 138, 48)); c.rough -= .4 * wet
    c.lay(.42 * step(.50, .66, cloud(c.P, .085, 35, 3) + .35 * (cloud(c.P, .9, 37, 2) - .5)), rgb(64, 52, 38)); c.lay(.7 * step(1.75, 1.0, np.hypot(c.x - LID[0], c.y - LID[1]) / LID[2] + .9 * (cloud(c.P, .35, 39, 3) - .5)), SOOT)          # dirt that was trodden in, oil round the lid
    for x, y, q in ((-33, 30, 5), (47, -12, 4), (-8, -52, 4.5), (20, 40, 4), (-52, -14, 5)): c.lay(.5 * step(1.1, .5, np.hypot(c.x - x, c.y - y) / q + .9 * (cloud(c.P, .3, int(x + 60), 2) - .5)), SOOT * 1.4)
    c.lay(deep, PIT); c.lies -= deep * 2 + 1 - .9 * step(.45, .66, cloud(c.P, .055, 27, 2) + .14 * step(15, 1, edge) + .05 * step(9, 2, far) - .25 * step(25, 16, r))          # snow and sand lie in wide soft drifts, most of them along the edge and beside the ramps, and none about the tank
    frosty(c, .31, free=.4 * step(7, 1, edge + 8 * (n - .5)))
    # By night a weak light comes out of the pits where they are nearest to the tank, and from about its foot, as if people worked below; nobody does when it has been hit, and there the game's own planes of light lie in the pits
    if not hurt: c.glow = c.glow + LIGHT_ * (.42 * deep * step(46, 21, r) * step(18, 24, r) + .10 * step(3, 0, far) * step(46, 21, r) * (1 - deep) + .45 * step(15, 8, r))[:, None]
    x, y, a, e = GRATE; u, v = c.x - x, c.y - y; on = step(.1, -.1, np.maximum(np.abs(u) - a, np.abs(v) - e)); bars = np.minimum(np.abs((u + 1) % 2 - 1), np.abs((v + 1) % 2 - 1)); c.lay(on, DARK * .5); c.lay(on * step(.42, .24, bars), IRON * .8); c.lies -= on * 1.5
    c.lay(.4 * (1 - on) * step(5, 0, np.maximum(np.abs(u) - a, np.abs(v) - e) + 4 * (n - .5)), SOOT)
def kerbs(b):
    """Steel along the edge of each pit, and round the grate"""
    M = list(AT.values()); q = []
    for y, w in ((-4.5, .45), (4.5, .45)): q += solid([[(x, y + s * w, z) for s, z in ((-1, .6), (1, .6), (1, YARD + .6), (-1, YARD + .6))] for x in (-1.9, 37.7)], .1)
    q += solid([[(x, y, z) for x, z in ((36.8, .6), (37.7, .6), (37.7, YARD + .6), (36.8, YARD + .6))] for y in (-4.1, 4.1)], .1)
    each(b, q, lambda c: (metal(rgb(150, 134, 102), 3, .5)(c), joints(c, (6.2, c.a, 2), dark=.3)), ['body'] * 9, M, .6, alike=True)
    x, y, a, e = GRATE; b.walls(box(x - a - .9, x + a + .9, y - e - .9, y + e + .9), (0, YARD + .6), .9, paint=metal(IRON * .9, rust=.4), w=.15, fine=.7)
    def lid(c): q, t = np.hypot(c.b, c.c), np.arctan2(c.c, c.b); metal(IRON * .85, rust=.3)(c); c.lay(.7 * step(.5, .8, np.abs((q + .8) % 1.6 - .8) / .8) * (q < 4) * step(.1, .3, np.abs((t / (np.pi / 4)) % 1 - .5)), DARK * .8); c.lies -= 1
    x, y, r = LID; b.round([(0, r), (.5, r), (.5, r - .5), (.4, r - .55), (.4, 0)], put((x, y, YARD - .1), UP), lid, 20, w=.1)
def hoses(b):
    """From the tank to the ramps, over the ground"""
    for i, (a, turn, e, side) in enumerate(((-100, -116, 24.5, 8), (-45, -30.5, 29, 7.5), (165, -173, 27, 8.5), (70, 56, 26, 9), (20, 16, 29, -8))):
        p, q = (V(math.cos(math.radians(t)) * r, math.sin(math.radians(t)) * r, 1) for t, r in ((a, 16.3), (turn, e))); d = unit(V(-(q - p)[1], (q - p)[0], 0)); m = (p + q) / 2 + d * side; s = np.linspace(0, 1, 8)[:, None]
        b.tube(np.r_[[p + (0, 0, 1.5)], (p * (1 - s) ** 2 + 2 * m * s * (1 - s) + q * s * s) * (1, 1, 0) + (0, 0, YARD + .45)], .55, lambda c: (c.lay(c.all, RUBBER * 1.25, .6), joints(c, (3.1, c.x + c.y, 0), dark=.35, wide=.3)), 6, fine=.6)

def smoked(c, spots, flecks=0.):
    """Ground that has burnt: smoke that runs out softly through brown over many units, each place as dark as its fire was, and black only in its heart, which is full of coarse cinders; flecks: how many pale bits of wall lie in it. spots: (x, y, radius, how strong it was, 0 to 1). Out: how black it is."""
    far = np.array([np.hypot(c.x - x, c.y - y) / r for x, y, r, *_ in spots]); much = np.array([q[3] for q in spots])[:, None]
    wide, n, fine = cloud(c.P, .07, 83, 3) - .5, cloud(c.P, .19, 85, 4) - .5, cloud(c.P, .8, 87, 2) - .5; veil = (much * step(1.9, .45, far + 1.5 * wide + .8 * n)).max(0); core = np.clip((1.3 * much * step(1.25, .4, far + .9 * wide + 1.2 * n + .3 * fine)).max(0), 0, 1)
    c.col = c.col * (1 - veil[:, None] * V(.50, .58, .64)); c.lay(.92 * core, rgb(34, 29, 25) * (.7 + .8 * (fine + .5))[:, None])
    # Cinders: stone by stone, more of them the nearer the heart is, black with a grey back and a dark gap below each
    for size, seed, least in ((2.1, 21, .30), (1.15, 29, .22)): joint, who = cells(c, size, seed, .2); luck, tone = chances(seed + 3, who * 97), chances(seed + 5, who * 61); on = step(-.06, .08, core - least - .75 * luck) * step(.95, .55, joint); c.col = c.col * (1 - .45 * on)[:, None]; c.lay(on * step(.75, .3, joint), rgb(36, 32, 30) * (.5 + 1.9 * tone ** 2.2)[:, None])
    if flecks:
        for size, part in ((1.15, .24), (2.0, .15)): joint, who = cells(c, size, 7 + int(size * 9), .22); tone = chances(12, who * 97); on = flecks * step(.2, .42, veil) * (who > 1 - part) * step(.70, .42, joint); c.lay(on * step(.55, .2, joint), np.array([rgb(188, 168, 126), rgb(142, 96, 66), rgb(104, 104, 108), rgb(84, 74, 62), rgb(206, 192, 158)])[np.minimum(tone * 5, 4).astype(int)] * .8)
    c.bare = np.maximum(c.bare, np.clip(veil * 1.3, 0, .9)); c.lies -= .95 * np.maximum(core, .75 * veil); return core

def yard(b, H):
    def paint(c):
        ground(c, b.hurt)
        if H['ash']: smoked(c, [(*q, k + .2 * (i * 7 % 5) / 4) for spots, k in ((H['ash'], .38), (H['burnt'], .8)) for i, q in enumerate(spots)], .6 if b.state == 'ruin' else .25); c.lay(pits(c)[0], PIT)
        for x, y, q in H['puddles']: d = np.hypot(c.x - x, c.y - y) / q + 1.5 * (cloud(c.P, .16, 31, 3) - .5); m = .85 * step(1, .8, d) * (1 - pits(c)[0]); c.lay(m, mix(rgb(54, 64, 26), rgb(98, 118, 44), step(.95, .4, d))); c.rough -= .5 * m; c.bare = np.maximum(c.bare, m)          # what has leaked out, dull: the green that one finds is the tank's, and nothing of it shines by night
    b.slab(box(-66, 67, -62, 54), YARD, 3, paint, fine=.9); kerbs(b); hoses(b)
    worn(b, [(65, -3), (65, 52), (-63.5, 52), (-63.5, 0)], (-2, 8.7), 2.2, .2, .4, .3, False, H['wall'], r=.6, paint=mud(rgb(208, 198, 164), 6, bare=0, brick=rgb(206, 170, 100), flakes=.85, splash=2.5), seed=2)
    for at, lean in H['pillars']: pillar(b, at, 15.6, 2.3, ((.30, 1.9), (.72, 1.9)), paint=mud(rgb(186, 144, 112), bare=1.3, brick=rgb(158, 106, 78), gain=1.25), head=clay(LIME * .98), lean=lean)

def slit(side, at, wide=1.1, low=9.8, high=13.6, glow=0.):
    """A narrow hole in a thick wall. By night a little lamp burns deep behind it (glow): the original's are dark in a plain night and lit in snow, and one file serves for both"""
    def fill(c, u, v): c.lay(c.all, rgb(40, 32, 24)); c.lay(step(.24, .1, np.abs((v / (high - low) * 3 + .5) % 1 - .5) * (high - low) / 3) * .6, rgb(92, 66, 42)); c.lies -= 1; c.glow = c.glow + rgb(255, 192, 100) * (glow * (.7 + .3 * v / (high - low)))[:, None]
    return opening(side, at, wide, low, high, fill=fill, deep=.35, frame=.28)
def bright_slit(side, at, wide=1.7, low=9.1, high=13.4):
    """The same where the storm has been hit: there the original's shine in every night, pale yellow. No soot puts it out, and it lies as good as level in the wall with its frame painted: behind a real one nothing of it is seen from the side."""
    def fill(c, u, v): e = np.minimum(np.minimum(u, wide - u), np.minimum(v, high - low - v)); pane_ = step(.22, .28, e); c.lay(c.all, rgb(168, 134, 84)); c.col = c.col * (1 - .6 * step(.1, 0, e))[:, None]; c.lay(pane_, rgb(38, 30, 23)); c.lay(pane_ * .5 * step(.2, .1, np.abs(v - (high - low) * .55)), rgb(92, 66, 42)); c.lies -= 1; c.bare = c.all * 1.; c.glow = c.glow + rgb(240, 222, 122) * pane_[:, None]
    return opening(side, at, wide, low, high, fill=fill, deep=.04)
def dimly(paint): """The frames of those holes take a little of the light"""; return lambda c: (paint(c), setattr(c, 'glow', c.glow + rgb(255, 160, 64) * .14))
def ochre(x0):
    """The plaster of the towers: ochre and mottled, not one clean yellow, with the edges of its corners rubbed brown"""
    coat = mud(rgb(222, 194, 122), top=19.5, bare=.35, amount=.3, brick=rgb(186, 140, 84), coarse=.9)
    def paint(c):
        coat(c); upright = np.abs(c.N[:, 2]) < .6; c.lay(.5 * upright * step(.50, .68, cloud(c.P * V(1, 1, .7), .17, 41, 3)), rgb(198, 148, 70)); c.lay(.5 * upright * step(.55, .70, cloud(c.P, .42, 43, 3)), rgb(240, 218, 162)); c.col = c.col * (1 + .5 * (cloud(c.P, 1.25, 45, 2) - .5) * upright)[:, None]
        corner = np.min([np.maximum(np.abs(c.x - x), np.abs(c.y - y)) for x in (x0, x0 + 18.9) for y in (34, 51.9)], 0); c.col = c.col * (1 - upright * (.24 * step(1.75, 1.6, corner) + .22 * band(1.55, 1.85, corner, .08)))[:, None]
    return paint
def sloping(low):
    """How far a wall has come down that stands `low` high at its four corners (front left, front right, back right, back left): the left tower in ruins, of which the outer corner with its aerial is left"""
    def f(x, y): u, v = np.clip((x + 64) / 18.9, 0, 1), np.clip((y - 34) / 17.9, 0, 1); return 20 - ((low[0] * (1 - u) + low[1] * u) * (1 - v) + (low[3] * (1 - u) + low[2] * u) * v)
    return f
def towers(b, H):
    """On the left one a platform between four posts, over which a cloth is hung (scudstorm_cloth.py); the right one has a flat roof on posts with a sign on it; each with an aerial."""
    for n, x0 in enumerate((-64, 46.5)):
        coat, since = ochre(x0), len(b.pieces); plan = box(x0, x0 + 18.9, 34, 51.9); bites = H['towers'][n]; clay_walls(b, plan, (-1, 20), 1.5, [bright_slit(s, a) if b.hurt else slit(s, a, glow=1.3) for s in range(4) for a in ((5, 13.5) if s != 2 else (9.5,))], bites, lean=.35, paint=coat, inside=mud(WALL * .62, bare=0), low=17.5 if not bites else .4, trim=dimly(mud(rgb(196, 160, 98), bare=0)), w=.35)
        z = H['level'][n]; floor = inset_(plan, 1.2); holes = H['floors'][n]
        if bites: b.floor(floor, YARD + .2); b.add([panel(put((0, 0, z)), bitten(floor, [(x, y, q * .95) for x, y, q, h in bites if h < z], 3), holes)] + [rim(put((0, 0, z)), bitten(floor, [(x, y, q * .95) for x, y, q, h in bites if h < z], 3), .9)] + [rim(put((0, 0, z)), h, .9, False) for h in holes], packed(rgb(150, 130, 92) if n == 0 else TARRED))
        else: b.floor(floor, z, packed(rgb(150, 130, 92)))
        for k, (x, y) in enumerate(((x0 + 1.5, 35.5), (x0 + 17.4, 35.5), (x0 + 17.4, 50.4), (x0 + 1.5, 50.4))):
            if k not in H['gone'][n] and all(np.hypot(x - q[0], y - q[1]) > q[2] + 1 for q in bites): b.box((x - 1.25, x + 1.25), (y - 1.25, y + 1.25), (18.8, 23 if n == 0 else 22), mud(WALL * 1.02, bare=0), w=.3)
        if H['slope'][n]: sunk(b, sloping(H['slope'][n]), 7.6, 20, b.pieces[since:])
    b.on('body', lean=H['ladder']); b.ladder((-44.2, 41, .4), (-45.6, 41, 21.6), 2.4, TIMBER * 1.2, 1.8); b.on('body')
    def sign_(c):
        """Dark sheet with our rocket daubed across its waves, its nose away from whoever looks as one usually does; snow and sand lie in streaks along the waves"""
        metal(rgb(74, 67, 56), 7, .25)(c); deep = 1 - ridges(c.x, 1.7); c.col = c.col * (1.10 - .44 * deep)[:, None]; joints(c, (8.6, c.y, .6), dark=.3, wide=.2); x, y, t = (c.x - 56.1) / 1.12, (c.y - 43) / 1.12, math.radians(127); u, v = x * math.sin(t) - y * math.cos(t), x * math.cos(t) + y * math.sin(t); top = c.N[:, 2] > .8
        m = top * np.maximum(*rocket_sign(u, v + .2)); c.lay(.5 * top * step(.05, .5, cloud(c.P, .3, 5, 2) - .35) * (1 - m), rgb(52, 44, 36)); c.lay(.97 * m * (1 - .2 * deep), rgb(246, 240, 220)); near = top * step(8.2, 6.9, np.hypot(u, v)); c.lies -= .86 * (1 - step(.43, .58, cloud(c.P * V(1, .16, 1), .55, 21, 3))) * (1 - near) + near * (.72 + .3 * m)
    b.on('body', lean=H['lid']); b.stack(bitten(box(47, 65.2, 34.4, 51.6), H['lid_bites'], 4), [(22, 0), (23.1, .1)], sign_, w=.25, fine=1.2)
    if b.state == 'ruin': b.rods([((x, 50.6, 21.5), (x + e, y, 21.5)) for x, y, e in ((49.6, 35.2, -.3), (54.4, 34.2, .2), (59.3, 32.9, -.2), (63.2, 34.6, .1))], .5, charred, 5)          # it has slipped, rafters and all, and hangs down over the front wall
    b.on('body')
    for (x, y, z, h, r), lean in zip(((-62.4, 50.4, 23, 12.4, .3), (63.7, 49.8, 23, 26, .42)), H['masts']): b.on('body', lean=lean); b.mast((x, y, z), h, r, IRON * 1.2, ball=False); b.on('body')
def inset_(plan, t): return inset(np.c_[flatly(plan), 0 * flatly(plan)[:, :1]], up_, t, False)[:, :2]
def streaked(*a, **k):
    """Corrugated sheet on which more snow lies, in streaks along its waves"""
    coat = sheet(*a, **k); return lambda c: (coat(c), np.add(c.lies, .55 * step(.42, .56, cloud(c.P * V(1, .2, 1), .55, 29, 3)), out=c.lies))
def old_door(wide, high):
    """Two leaves of worn warm wood in an arch: boards, a carved rhomb with a flower in it in each, a border along the arch, studs; paler where hands and sand have rubbed it"""
    def fill(c, u, v):
        x, r = u - wide / 2, wide / 2; q = np.abs(x); up = v - (high - r); e = np.where(up > 0, r - np.hypot(x, up), r - q); e = np.minimum(e, v + .6); grain = cloud(np.c_[u * 2.2, v * .16, 0 * u], 1., 3, 3); old = cloud(np.c_[u, v, 0 * u], .4, 9, 3); k = np.floor(u / .93)
        c.lay(c.all, rgb(176, 116, 62), .85); c.col = c.col * ((.82 + .36 * chances(4, k)) * (1 + .9 * (grain - .5)))[:, None] * (1 - .55 * np.exp(-(((u / .93) % 1 - .5) ** 2 - .25) ** 2 / .0045))[:, None]
        # Carved and once painted: ochre on a dark ground
        x2, y2 = q - wide * .25, (v - high * .40); rhomb = np.abs(x2) / 1.02 + np.abs(y2) / 2.5; a, d = np.arctan2(y2 * .5, x2), np.hypot(x2, y2 * .5); flower = np.abs(d - .30 - .18 * np.cos(4 * a)); cut = np.minimum(np.abs(rhomb - .92) * .8, np.minimum(np.abs(e - 1.0), np.where(up > -.2, np.abs(((np.degrees(np.arctan2(up, x)) / 22.5) % 1) - .5) * .9 + 9 * (np.hypot(x, up) > r - 1.05) + 9 * (np.hypot(x, up) < .5), 9)))
        low = step(1.22, 1.0, rhomb) * (e > 1.1); c.lay(.72 * low, rgb(84, 46, 26)); c.lay(.72 * step(1.0, .8, e), rgb(104, 60, 34)); c.lay(.92 * step(.20, .09, cut), rgb(240, 196, 104)); c.lay(.92 * step(.15, .06, flower) * (rhomb < .8), rgb(244, 206, 116))
        c.lay(step(.20, .12, np.hypot((v / 1.3 % 1 - .5) * 1.3, e - .5)), rgb(232, 206, 150)); c.col = c.col * (1 - .8 * step(.16, .07, q))[:, None]; c.lay(.35 * step(.54, .70, old), rgb(206, 166, 112)); c.lay(.45 * step(2.2, .2, v + 2 * (old - .5)), rgb(74, 52, 34)); c.lies -= 1
    return fill
def bunker(b, H):
    """Where the crew sits: thick walls of grey clay with a round door, a roof of dark sheet, two aerials; on the taller one waves the flag"""
    grey = mud(rgb(168, 160, 126), 14, 8, bare=.35, brick=rgb(126, 116, 88))
    clay_walls(b, box(-7, 8, 37, 52), (-1, 15.4), 1.6, [slit(0, x, 3.9, 9.8, 12.2) for x in (4, 10.6)], H['hut'], lean=.4, paint=grey, inside=mud(rgb(96, 88, 66), bare=0), trim=mud(rgb(150, 138, 106), bare=0), w=.4)
    b.stack(box(-11.5, -6.6, 39.8, 52), [(-1, 0), (10.6, .3), (11, .7)], grey); b.walls([(7.4, 40), (12.4, 40), (12.4, 51.9), (7.4, 51.9)], (-1, 12.4), 1.3, [opening(1, 5.5, 6., .4, 10.9, 3., .3, old_door(6., 10.5), .75)], lean=.2, paint=grey, trim=mud(rgb(190, 174, 134), bare=0), w=.35, fine=1.3); b.floor(box(7.5, 12, 40.4, 51.5), 11.6, packed(rgb(120, 112, 88)))
    b.add([face(np.array([(7.2, y, 12.2), (12.2, y, 12.2), (7.2, y, 14.1)])[::s], V(0, -s, 0)) for y, s in ((40.1, 1), (51.8, -1))], grey)
    tin(b, [(-8, 35.8, 15.5), (9, 35.8, 15.5), (9, 53, 16.6), (-8, 53, 16.6)], 4, 1, colours=(rgb(104, 98, 78), rgb(92, 88, 70), rgb(112, 102, 80)), seed=3, rust=.35 + .3 * b.hurt, gone=H['tin_gone'], moved=H['tin_moved'], sag=H['tin_sag'], paint=streaked)
    tin(b, [(13.3, 39.1, 12.3), (13.3, 52.6, 12.3), (7.3, 52.6, 14.3), (7.3, 39.1, 14.3)], 3, 1, colours=(rgb(104, 98, 78), rgb(92, 88, 70)), seed=5, rust=.35 + .3 * b.hurt, gone=H['porch_gone'], moved=H['porch_moved'], paint=streaked)
    if H['tin_gone']: b.floor(box(-6, 7, 38, 51), YARD + .2); b.rods([((x, 37, 14.9), (x + .3, 52, 15.6)) for x in (-4, .5, 5)], .45, TIMBER * .6, 5)
    b.on('body', lean=H['flag']); b.mast((-3.7, 48.7, 16), 30, .34, IRON * 1.2, ball=False); b.on('body', lean=H['aerial']); b.mast((-1.4, 49.8, 16), 16.5, .3, IRON * 1.3, arms=((13, 3, 30), (10.5, 4.2, 30)), ball=False); b.on('body')
def chest(size, colour=rgb(108, 106, 66), burnt=False):
    def skin(c):
        n = np.abs(c.LN).argmax(1); q = np.stack([c.a, c.b, c.c]); u, v = np.where(n == 0, q[1], q[0]), np.where(n == 2, q[1], q[2]); U, W_ = np.where(n == 0, size[1], size[0]) / 2, np.where(n == 2, size[1], size[2]) / 2; c.lay(c.all, colour, .85); i = np.floor(u / 1.15); c.col = c.col * (.9 + .2 * chances(4, i, n))[:, None] * (1 - .35 * np.exp(-(((u / 1.15) % 1 - .5) ** 2 - .25) ** 2 / .003))[:, None]
        e = np.minimum(U - np.abs(u), W_ - np.abs(v)); d = np.minimum(np.abs(u / U - v / W_), np.abs(u / U + v / W_)) * W_ * .7; m = np.maximum(step(.95, .8, e), step(.5, .36, d)); c.col = c.col * (1 - .3 * np.exp(-((e - .95) / .14) ** 2))[:, None]; c.lay(m, colour * 1.34); c.lay(.5 * step(.52, .68, cloud(c.P, .5, 97, 3)), colour * .5); c.lies -= .25
        if burnt: n = cloud(c.P, .32, 91, 3) + .18 * (c.c / size[2]); c.lay(.93 * step(.36, .58, n), SOOT * (.7 + .9 * cloud(c.P, 1.1, 93, 2))[:, None]); c.col = c.col * .82; c.lay(.5 * step(.60, .66, cloud(c.P, .9, 95, 2)), ASH * 2.2); c.bare = c.all * .8; c.lies -= .7
    return skin
def goods(b, H):
    for x, y, t, size in ((-8.2, 34.3, -49, (8.4, 6.6, 5.6)), (17.3, 44.9, 25, (6.8, 6.8, 6))): b.box((-size[0] / 2, size[0] / 2), (-size[1] / 2, size[1] / 2), (0, size[2]), chest(size, burnt=b.hurt), at=[put((x, y, YARD), about('z', t))], w=.2)
    drums(b, [(-37.2, 30.6, YARD), (-41.3, 30, YARD), (-39, 27.1, YARD)], rgb(150, 76, 46)); drums(b, [(59.6, 29.4, YARD), (55.8, 30.6, YARD)], rgb(72, 104, 96)); drums(b, [(-22.4, 47.6, YARD), (-18.6, 48.4, YARD), (-20.2, 44.6, YARD)], rgb(120, 126, 70))

# ---------------------------------------------------------------- the tank
POISON, TANK, SIDE = rgb(118, 158, 44), (.6, .6, 0), 7.8                 # its paint; where its middle is; how far its six walls are from it
CORNERS = [8 + 60 * k for k in range(6)]                                 # its edges, in degrees
def six(r): return [(r * math.cos(math.radians(t)), r * math.sin(math.radians(t))) for t in CORNERS]
def wall_at(t, z, out=0.): """A place on its wall: so many degrees round it, so high"""; q = math.radians(t); r = (SIDE + out) / math.cos(math.radians((t - 8) % 60 - 30)); return V(r * math.cos(q), r * math.sin(q), z)
def poison(H):
    """Old green enamel on riveted steel: bleached on its lid, green on its shoulder, and so dirty below that its foot is nearly black; a dark seam with bolts round the lid, rust that runs down from it. In one that was hit: black where it has burnt, round each hole most, and what has leaked out."""
    def skin(c):
        z, lid, t = c.c, c.LN[:, 2] > .5, np.degrees(np.arctan2(c.b, c.a)); k = np.floor((t - 8) / 60); way = np.hypot(c.a, c.b) * np.sin(np.radians((t - 8) % 60 - 30)); n, fine = cloud(c.L, .3, 6, 3), cloud(c.L, 1.05, 9, 3); run = lambda seed, wide=1., long=.055: cloud(np.c_[way * wide + 11 * k, z * long, 0 * z], .9, seed, 3)
        h = z + 9 * (n - .5); c.lay(c.all, mix(mix(rgb(24, 26, 16), rgb(126, 200, 40), step(*((3, 8) if H['holes'] else (5, 11)), h)), rgb(192, 220, 124), .7 * step(16, 21.5, h + 6 * (run(21) - .5))), .6); c.col = c.col * (1 + 1.0 * (fine - .5))[:, None]
        c.lay(.62 * step(.54, .68, run(4)) * (z < 20.4), rgb(36, 44, 20)); c.lay(.45 * step(.56, .68, run(5, 1.4)) * step(9, 14, z) * (z < 20.4), rgb(186, 196, 128)); c.lay(.62 * step(.60, .70, run(14, 1.5)) * step(8, 19, z) * (z < 20.5), rgb(136, 76, 36)); c.col = c.col * (1 - .5 * np.exp(-((z - 12.2) / .2) ** 2) + .3 * np.exp(-((z - 12.7) / .25) ** 2))[:, None]
        rim_ = (z > 20.3) & ~lid; c.lay(rim_ * .8, rgb(96, 104, 62)); c.col = c.col * (1 - .6 * rim_ * step(.42, .3, np.hypot((way / 1.5 % 1 - .5) * 1.5, z - 21.2)))[:, None]
        # The lid: pale, its seam a hand's breadth from the edge, a bolt each two feet outside of it
        hit = bool(H['holes']); c.lay(lid * .94, rgb(162, 206, 104) if hit else rgb(188, 210, 146)); c.lay(lid * .7 * step(.44, .60, cloud(c.L, .34, 31, 3)), rgb(92, 146, 40) if hit else rgb(118, 136, 62)); c.col = np.where(lid[:, None], c.col * (1 + .7 * (fine - .5))[:, None], c.col); q = c.edge; c.lay(lid * .88 * np.exp(-((q - 1.35) / .24) ** 2), rgb(40, 46, 26)); c.lay(lid * .4 * step(1.2, .7, q), rgb(84, 92, 50)); c.col = c.col * (1 - .6 * lid * step(.34, .2, np.hypot((way / 1.7 % 1 - .5) * 1.7, q - .68)))[:, None]; c.lay(lid * .5 * step(.58, .7, cloud(c.L, .5, 33, 3)), rgb(120, 84, 48))
        c.lies += np.where(lid, .8 * step(.38, .58, cloud(c.L, .24, 24, 2)) - .72, -.8)
        for x, y, h0, r in H['burns']: d = np.linalg.norm(c.L - V(x, y, h0), axis=1) / r + 1.5 * (cloud(c.L, .34, 71, 3) - .5) + .5 * (run(72) - .5); k_ = step(1.15, .55, d); c.col = c.col * (1 - .22 * step(1.5, .95, d))[:, None]; c.lay(.95 * k_, SOOT * (.55 + .9 * fine)[:, None]); c.bare = np.maximum(c.bare, k_ * .9); c.lies -= .9 * k_
        for t0, h0, r in H['holes']: d = np.hypot((((t - t0) + 180) % 360 - 180) * .142, z - h0) / r + 1.1 * (cloud(c.L, .45, 11, 3) - .5); leak = step(1.5, .5, np.abs((((t - t0) + 180) % 360 - 180) * .142 + .5 * np.sin(z * .6)) / (.35 * r)) * (z < h0) * step(h0 - 11, h0 - 2, z); c.lay(.85 * leak, rgb(150, 184, 48)); c.lay(step(1.18, 1.1, d), rgb(170, 164, 136)); c.lay(step(1.0, .94, d), DARK * .4); c.bare = np.maximum(c.bare, step(1.18, 1.1, d)); c.lies -= step(1.2, 1, d)
        inside = (c.LN[:, 2] > .97) & (z > 21.5); c.lay(inside, DARK * .3); c.lay(.7 * inside * step(2.2, 3.4, q), rgb(64, 84, 22)); c.lies -= inside * 2
    return skin
def danger(c):
    """A yellow plate with three rings about a fourth: poison. Everybody knows it, and it is no writing."""
    u, v = c.b, c.c; c.lay(c.all, rgb(36, 34, 28)); front = c.LN[:, 0] > .5; d = np.full(len(u), 9.)
    for t in (90, 210, 330): x, y = 1.15 * math.cos(math.radians(t)), 1.15 * math.sin(math.radians(t)); q = np.hypot(u - x, v - y); d = np.minimum(d, np.where(np.hypot(u - 2.1 * x, v - 2.1 * y) < .62, 9, np.abs(q - .98) - .26))
    d = np.minimum(d, np.abs(np.hypot(u, v) - .95) - .12); c.lay(front * step(.06, -.06, d), rgb(255, 220, 60)); e = np.minimum(2.5 - np.abs(u), 2.9 - np.abs(v)); c.lay(front * step(.35, .25, e), rgb(244, 206, 60)); c.lay(front * .55 * step(.56, .68, cloud(c.L * V(1, 1.4, .35), .9, 8, 3)), rgb(96, 84, 40)); c.col = c.col * 1.2; c.bare = c.all; c.lies -= 1
# What the shield is made of, plate by plate: rusty sheet with dents, boards from a fence, bare steel, corrugated iron
def rusty(base=rgb(122, 70, 42), seed=3, dents=()):
    """Sheet that has rusted through and through: brown, with bright rust that has run down it, worn pale at its upper edge, and dents as of blows"""
    def skin(c):
        u, v = c.b, c.c; c.lay(c.all, base, .9); run = cloud(np.c_[u * 1.25, v * .09, 0 * u], 1., seed, 3); n, fine = cloud(c.L, .30, seed + 1, 3), cloud(c.L, 1.3, seed + 2, 2); c.lay(.8 * step(.50, .68, run), rgb(190, 104, 48)); c.lay(.7 * step(.52, .68, n), rgb(76, 46, 34)); c.lay(.5 * step(8, 12.5, v + 5 * (run - .5)) * step(.45, .6, fine), rgb(196, 170, 138)); c.lay(.6 * step(4, .3, v + 4 * (n - .5)), rgb(48, 34, 26)); c.col = c.col * (1 + .7 * (fine - .5) - .45 * np.exp(-((u - .25) / .16) ** 2) + .25 * np.exp(-((u - .55) / .2) ** 2))[:, None]
        for x, y in dents: d = np.hypot(u - x, v - y); low = (v - y) + .5 * (u - x); c.col = c.col * (1 - .62 * np.exp(-(d / .62) ** 2) + .55 * np.exp(-((d - 1.05) / .34) ** 2) * step(.3, -.5, low) - .3 * np.exp(-((d - 1.1) / .4) ** 2) * step(-.3, .5, low))[:, None]
        c.lies -= .6
    return skin
def bare_steel(seed=5, rough=.45):
    """Blue-grey plate without paint, scraped bright, dull where it was wet, a little rust along its seams"""
    def skin(c):
        u, v = c.b, c.c; c.lay(c.all, rgb(128, 142, 150), rough); n, run, fine = cloud(c.L * V(1, 1.1, .6), .42, seed, 3), cloud(np.c_[u * .9 + .35 * v, v * .16, 0 * u], 1., seed + 1, 3), cloud(c.L, 1.2, seed + 2, 2); c.lay(.85 * step(.50, .64, n), rgb(206, 216, 218)); c.lay(.75 * step(.50, .66, run), rgb(74, 88, 98)); c.col = c.col * (1 + .5 * (fine - .5))[:, None]
        for x in (-1.9, 1.7): c.lay(.7 * np.exp(-((u - x) / .17) ** 2), rgb(66, 62, 60))
        c.lay(.6 * step(.60, .70, cloud(np.c_[u * 1.4, v * .1, 0 * u], 1., seed + 4, 3)), rgb(150, 94, 56)); c.lay(.6 * step(3, .3, v + 4 * (n - .5)), rgb(44, 42, 40)); c.lies -= .6
    return skin
def waves(base, seed=4):
    def skin(c): v = c.c; n = cloud(c.L, .3, seed, 3); c.lay(c.all, base, .8); c.col = c.col * (1.15 - .55 * (.5 - .5 * np.cos(c.b * 2 * np.pi / 1.35)) ** 1.4)[:, None]; c.lay(.75 * step(.48, .66, cloud(np.c_[c.b * .8, v * .1, 0 * v], 1., seed + 2, 3) + .03 * (6 - v) / 6), RUSTY * .9); c.lay(.6 * step(3.5, .3, v + 4 * (n - .5)), rgb(42, 36, 30)); c.lies -= .6
    return skin
BOARDS = (-5.7, -3.9, -1.95, .1, 1.9, 3.9, 5.7), (12.5, 11.7, 13.1, 12.2, 12.9, 11.9)          # from a fence: where each of them ends, and how high it is
def boards(c):
    """Rough boards of a fence side by side, black between them, stained from above, one paler than the next"""
    k = np.clip(np.searchsorted(BOARDS[0], c.b / np.interp(c.c, (0, 13), (1, .78))) - 1, 0, 5); x = c.b / np.interp(c.c, (0, 13), (1, .78)); gap = np.min([np.abs(x - q) for q in BOARDS[0]], 0); tone = np.array([.92, 1.16, .80, 1.05, 1.22, .88])[k]; grain = cloud(np.c_[c.b * 2.4 + 9 * k, c.c * .14, 0 * x], 1., 3, 3); old = cloud(np.c_[c.b * .6 + 5 * k, c.c * .2, 0 * x], 1., 7, 3)
    c.lay(c.all, rgb(158, 130, 78), .95); c.col = c.col * (tone * (1 + 1.5 * (grain - .5)))[:, None]; c.lay(.5 * step(.54, .68, old), rgb(206, 186, 128)); c.lay(.8 * step(.55, .40, old + .05 * (c.c - 6) / 6), rgb(54, 42, 28)); c.lay(.5 * step(4, .3, c.c + 3 * (old - .5)), rgb(44, 34, 26)); c.col = c.col * (1 - .88 * step(.27, .12, gap) * (np.abs(c.LN[:, 0]) > .5))[:, None]; c.lies -= .6
PLATES = [rusty(rgb(112, 66, 42), 3, ((-2.3, 7.6), (2.5, 7.9), (2.2, 3.4))), boards, bare_steel(5), rusty(rgb(150, 82, 46), 9), waves(rgb(150, 146, 124)), rusty(rgb(118, 72, 48), 15, ((.9, 6),)), bare_steel(11, .55), waves(rgb(128, 128, 104), 8), rusty(rgb(132, 58, 36), 21, ((-1.5, 4.5),))]
def shield(b, H):
    """Nine plates about its foot, no two alike, which lean inwards; some with a hood over a slit to look through"""
    foot, top = 16.4, 12.9
    for i, (coat, lean) in enumerate(zip(PLATES, H['plates'])):
        if lean is None: continue
        M = put((.6, .2, 0), about('z', -67 + 40 * i)) @ lean; g = np.random.default_rng(i); w, h, t = 5.8 + .2 * g.uniform(-1, 1), 12.3 + 1.2 * g.uniform(-1, 1), g.uniform(-.6, .6); at = lambda y, z: V(foot + (top - foot) * z / 12.3, y * (1 - .22 * z / 13), z)
        if coat is boards:
            left = [k for k in range(6) if k not in H['boards_gone']]; way = unit(V(12.3, 0, foot - top))
            for k in left:
                (y0, y1), z = BOARDS[0][k:k + 2], BOARDS[1][k]; f = np.array([at(y0, .3), at(y1, .3), at(y1, z), at(y0, z)]); back = f - way * .55; b.add([face(f, way), face(back[::-1], -way), face(np.array([f[3], f[2], back[2], back[3]]), unit(way * .1 + up_)), face(np.array([f[1], back[1], back[2], f[2]]), V(0, 1., 0)), face(np.array([back[0], f[0], f[3], back[3]]), V(0, -1., 0))], coat, M)
        else: b.add(solid([[at(-w - .2, .3) + (s, 0, 0), at(w + .2, .3) + (s, 0, 0), at(w, h + t) + (s, 0, 0), at(-w, h - t) + (s, 0, 0)] for s in (-.3, .3)], .15), coat, M)
        if i in (1, 2, 5, 7, 8): o = at(0, 9.4); b.add(solid([[o + (.1, y, -1.0) for y in (-3.3, 3.3)] + [o + (.35, y, .5) for y in (3.3, -3.3)], [o + (1.5, y, -1.5) for y in (-3.3, 3.3)] + [o + (1.1, y, -.1) for y in (3.3, -3.3)]][::-1], .08), (lambda c: (planks(rgb(186, 164, 128), 9)(c), blotch(c, 1.1, .7, .6, 4))) if coat is boards else metal(rgb(168, 150, 130), 4 + i, .6), M, fine=.8)
def torn(b, at, t, h, q, n=7):
    """Pieces of its wall that a blow has bent outwards round a hole: t, h: where on the tank, in degrees and up, q: how large"""
    g = np.random.default_rng(int(h))
    for i in range(n):
        a = (i + g.uniform(-.2, .2)) * 2 * math.pi / n; spot = lambda u, v, out: wall_at(t + math.degrees(u / 8.2), h + v, out); w = q * 2.2 / n; c_, s_ = math.cos(a), math.sin(a); k, l = q * 1.02, q * g.uniform(.25, .6)
        tri = np.array([spot(c_ * k - s_ * w, s_ * k + c_ * w, .1), spot(c_ * k + s_ * w, s_ * k - c_ * w, .1), spot(c_ * (k - l * .1), s_ * (k - l * .1), 1.4 * l + .5)]); no = unit(np.cross(tri[1] - tri[0], tri[2] - tri[0])); b.add([face(tri, no), face(tri[::-1], -no)], lambda c: (metal(rgb(96, 84, 66), 3, .5)(c), c.lay(.4 * step(.45, .6, cloud(c.P, .8, 5, 2)), SOOT), np.subtract(c.lies, 1, out=c.lies)), at, fine=.6)
def cistern(b, H):
    b.on('body', lean=H['tank']); at, paint = put(TANK), poison(H); wide = SIDE / math.cos(math.pi / 6); body = [(0, 0), (20.3, 0), (20.45, -.33), (21.9, -.33)]
    if not H['lid_gone']: b.stack(six(wide), body + [(25.3, 3.75)], paint, at=at, w=.2, fine=1.2)
    else:                                                                # a blast has torn its lid open: one sees into it, and a field of the lid stands up, bent
        b.stack(six(wide), body, paint, at=at, w=.2, fine=1.2); low, high, no = [(*q, 21.9) for q in six(wide + .38)], [(*q, 25.3) for q in six(wide - 4.33)], lambda k: unit(V(3.4 * math.cos(math.radians(38 + 60 * k)), 3.4 * math.sin(math.radians(38 + 60 * k)), 4.08)) * .3
        for k in range(6):
            q = np.array([low[k], low[(k + 1) % 6], high[(k + 1) % 6], high[k]])
            if k not in H['lid_gone']: b.add(solid([q - no(k), q], .1), paint, at, fine=1.1)
        k = H['lid_gone'][0]; q = np.array([low[k], low[(k + 1) % 6], high[(k + 1) % 6], high[k]]); q[2] = q[2] * .55 + q[1] * .45; q[3] = q[3] * .8 + q[0] * .2; out = V(math.cos(math.radians(38 + 60 * k)), math.sin(math.radians(38 + 60 * k)), 0); mid = (q[0] + q[1]) / 2; R = put(mid, np.stack([np.cross(out, up_), out, up_], 1)); b.add(solid([q - no(k), q], .1), paint, at @ R @ put(turn=about('x', -78)) @ np.linalg.inv(R), fine=1.)
    b.on('body', lean=H['tank'] @ H['ring'])
    def ring(c): army(c); t = np.degrees(np.arctan2(c.b, c.a)); way = np.hypot(c.a, c.b) * np.sin(np.radians((t - 8) % 60 - 30)); side = np.abs(c.LN[:, 2]) < .5; slot = np.maximum(np.abs(way) - 1.15, np.abs(c.c - 26.2) - .34); c.lay(side * step(.06, -.06, slot), DARK * .5); c.team = c.team * (1 - side * step(.06, -.06, slot))
    b.stack(six(4.75), [(24.8, 0), (27.9, 0), (28., .25)], ring, at=at, w=.2); iron = metal(rgb(156, 150, 132), 5, .45); top = put((*TANK[:2], 28), UP)
    def hatch(c): metal(rgb(196, 192, 176), 3, .4)(c); q, t = np.hypot(c.b, c.c), np.arctan2(c.c, c.b); c.col = c.col * (1 - .7 * np.exp(-((q - 3.0) / .17) ** 2) - .45 * step(.3, .15, np.abs(((t / (np.pi / 3)) % 1 - .5)) * q) * (q > 3.1) + .4 * (cloud(c.L, .9, 5, 2) - .5))[:, None]; c.lies -= .25
    b.round([(-.1, 3.7), (.55, 3.7), (.55, 3.15), (.75, 3.0), (.75, 0)], top, hatch, 14, w=.1); b.round([(1.35, 1.75), (1.72, 2.1), (1.35, 2.5)], top, iron, 14, w=0, fine=1.3); b.round([(.7, .62), (1.9, .5), (1.9, 0)], top, iron, 7, w=.08); b.rods([tuple(V(TANK[0] + r * math.cos(t), TANK[1] + r * math.sin(t), 29.55) for r in (.3, 2.1)) for t in np.radians((15, 105, 195, 285))], .24, iron, 4)
    b.on('body', lean=H['tank'])
    b.share(lathe([(-.1, .85), (.42, .68), (.42, 0)], 6, .1), metal(rgb(104, 106, 78), 3, .5), [at @ put((6.05 * math.cos(t), 6.05 * math.sin(t), 23.75), about('z', math.degrees(t)) @ about('y', -50)) for t in np.radians([38 + 60 * k for k in range(6) if k not in H['lid_gone']])], fine=1.1)
    for t, h, q in H['holes']: torn(b, at, t, h, q)
    for t in (-22, 98, 218): b.add([face(np.array([(0, y, z) for y, z in ((-2.5, -2.9), (2.5, -2.9), (2.5, 2.9), (-2.5, 2.9))], float), V(1., 0, 0))], danger, at @ put(turn=about('z', t)) @ put((SIDE + .15, .6, 15.4)), fine=1.3)
    b.on('body')
    # Three thick pipes lead out of it and down behind the shield; poison drips from their bends
    for t, h in ((-83, 14), (45, 17.5), (168, 15.5))[:H['pipes']]:
        o = V(math.cos(math.radians(t)), math.sin(math.radians(t)), 0); p = V(.6, .9, 0); b.pipe([p + o * 7.4 + up_ * h, p + o * 10.9 + up_ * h, p + o * 11.4 + up_ * 2], 1.25, lambda c: (metal(rgb(128, 116, 92), 5, .5)(c), c.lay(.6 * step(.52, .62, cloud(c.P * V(1, 1, .2), .7, 8, 2)) * step(h - 9, h, c.z), POISON)), 8)
    shield(b, H)

def fallen(x, z, *turns): return put((x, 0, z), turned(*turns)) @ put((-x, 0, 0))
I = np.eye(4)
def turn_at(p, *turns): return put(p, turned(*turns)) @ put(-V(*p))
CALM = dict(level=(17.6, 19), wall=[], pillars=[((-64.6, .4, .4), None), ((66.3, -3.4, .4), None)], towers=[[], []], floors=[[], []], gone=[(), ()], ladder=I, lid=I, lid_bites=[], masts=[I, I], hut=[], porch_gone=(), porch_moved={}, tin_gone=(), tin_moved={}, tin_sag=None, flag=I, aerial=I, tank=I, ring=I, holes=[], burns=[], lid_gone=(), pipes=3, plates=[I] * 9, boards_gone=(), slope=(None, None), puddles=[], soot=[], ash=[], burnt=[], heaps=[], litter=[], scraps=[], cinders=[])
HURT = CALM | dict(wall=[(24, 52, 9, 2), (-63.5, 22, 7, 3)], towers=[[(-45, 34, 11, 9)], [(46.5, 43, 6, 13)]], ladder=turn_at((-44, 41, 0), ('x', 14)), lid=turn_at((65, 43, 22), ('y', -3)), lid_bites=[(47, 36, 5)], masts=[turn_at((-62.4, 50.4, 20), ('x', 5)), I],
    tin_gone=(1,), tin_moved={2: put(turn=turned(('x', 7), ('z', 6)))}, flag=turn_at((-3.7, 48.7, 16), ('x', 6.5)), aerial=turn_at((-1.4, 49.8, 16), ('y', 24)), holes=[(-74, 16.6, 3.0)], burns=[(.8, -7.6, 18.6, 3.9), (1, 6, 24, 3), (-6, 3, 24, 3.4), (7.8, -1, 8.5, 2.8), (-7, -5, 12, 4.6)], lid_gone=(4,), plates=[fallen(16, 0, ('x', 4), ('y', -5)), I, fallen(16.4, .2, ('x', 5), ('y', 42)), I, I, None, I, fallen(16, .3, ('x', -7), ('y', 108)), fallen(16, 0, ('x', -9), ('y', -4))], boards_gone=(0, 3), puddles=[(7, -18, 4.6)],
    soot=[(-47, 36, 15, 15), (24, 51, 4, 12), (-63, 22, 4, 10), (9, -17, 2, 8), (-10, -16, 9, 5), (-9, 33, 3, 6), (16, 44, 3, 6), (47, 42, 17, 11), (0, 42, 16, 11), (1, 36, 5, 10), (-25, -12, 4, 8), (66.3, -3.4, 8, 6), (-64.6, .4, 6, 5)], ash=[(-41, 30, 14.7), (22, 46, 9.5), (4, -16, 14), (42, 41, 7.4), (-34, -34, 9)], burnt=[(20, -45, 9), (48, -45, 9), (54, -27, 7), (-30, -33, 10), (-50, -18, 8), (2, -50, 7), (-16, -47, 7), (38, -4, 8), (-10, 29, 9), (8, -20, 10), (63, -48, 7)], porch_moved={0: put(turn=turned(('x', -5), ('z', 4)))}, cinders=[(20, -45, 5), (-31, -34, 5.5), (54, -28, 4), (-50, -19, 4), (38, -4, 4)], heaps=[(-41.5, 31.5, 5.5, 3.2), (24, 48.6, 6.5, 2.4), (-60.6, 22, 4, 1.8), (43.5, 41, 3.6, 2)], litter=[(-38, 29, 7, 9), (22, 45, 7, 8), (14, -14, 7, 7)], scraps=[(30, -6, .5, 40, 6, 4), (-26, 32, .5, 120, 5, 3.4)])
RUIN = CALM | dict(level=(6.6, 4), slope=((12.7, 9, 13.9, 20), None), wall=[(24, 52, 13, 1), (-63.5, 20, 11, 1.5), (-30, 52, 8, 3), (65, 16, 10, 1.5)], pillars=[((-64, -.6, 2.2), turned(('y', 84), ('z', -9))), ((66.3, -3.4, .4), turned(('x', 7)))], towers=[[(-45, 34, 9.5, 11)], [(46.5, 34.5, 4, 6), (52, 34, 9, 16.1), (62, 34, 9, 16.1), (46.5, 42, 7, 9)]],
    ladder=turn_at((-43, 41, 0), ('y', 62), ('z', 40)), gone=[(), (0, 1)], lid=put((0, -2.2, .9)) @ turn_at((56, 51.6, 22), ('y', -3), ('x', 22)), lid_bites=[(47, 35, 6.5), (65.4, 34.2, 2.6)], masts=[turn_at((-62.4, 50.4, 23), ('x', 7), ('y', 9)), turn_at((63.7, 49.8, 18), ('x', 5))], hut=[(-7, 37, 7, 6), (5, 37, 5, 8)], tin_gone=(1, 3), tin_sag=lambda x, y: 5 * np.clip((x + 1) / 9, 0, 1) * np.clip((52 - y) / 15, 0, 1), flag=turn_at((-3.7, 48.7, 14), ('x', 16.5)), aerial=turn_at((-1.4, 49.8, 14), ('y', 38)),
    tank=put((.6, .9, -3.4)) @ put(turn=turned(('x', 15), ('y', 11))) @ put((-.6, -.9, 0)), ring=turn_at((3.4, -2, 25), ('x', 12), ('y', 15)), holes=[(-84, 15, 3.3), (98, 15, 3), (-135, 11, 2.6)], burns=[(.6, -8, 19.5, 3.6), (-5, 5, 24, 4), (-7, -4, 12, 4.4), (8.3, 2.6, 21, 2.6)], lid_gone=(4,), pipes=2, plates=[fallen(16, .2, ('x', 7), ('y', 58)), None, fallen(16, .2, ('x', -9), ('y', 106)), I, fallen(16, .2, ('x', 9), ('y', 112)), None, fallen(16, 0, ('x', 8), ('y', 10)), fallen(16, .3, ('x', -7), ('y', 108)), None], puddles=[(12, -15, 5.5), (-6, 22, 4.5)],
    soot=[(-49, 38, 12, 20), (24, 50, 2, 14), (-62, 20, 3, 13), (-30, 52, 3, 9), (63, 16, 3, 12), (8, -18, 2, 8), (47.5, 37, 11, 9), (1, 41, 14, 14), (-33, -7, 6, 8), (24, -30, 6, 7), (32, 9, 6, 6)], ash=[(-40, 29, 17.9), (22, 45, 12.6), (57, 17, 9.5), (14, -14, 21.0), (-16, -13, 16.8), (-6, 22, 12.6), (43, 36, 10.5), (-33, -37, 14.7), (40, -46, 14.7), (-52, -12, 11.6), (35, -24, 15), (4, -51, 15), (-58, -28, 13), (52, -36, 12), (-30, -52, 11)], burnt=[(20, -45, 11), (47, -47, 12), (50, -22, 12), (-30, -33, 12), (61, -49, 8), (46, -6, 11), (-50, -18, 8), (6, -20, 10)], porch_gone=(1,), porch_moved={0: put(turn=turned(('x', -6), ('y', 9)))}, cinders=[(20, -45, 6), (47, -46, 6.5), (50, -22, 6), (-30, -34, 6.5), (47, -7, 5), (-50, -19, 5)], heaps=[(-42, 31, 9.5, 5), (24, 45.4, 8.4, 3), (-59, 20, 6, 2.6), (-30, 49, 5, 2), (61, 16, 6, 2.4), (44, 37, 6.5, 3.6), (56, 42, 7, 6), (-7, 36, 4.5, 2.4)], litter=[(-38, 29, 9, 12), (21, 43, 9, 10), (14, -15, 9, 9), (-16, -14, 8, 7), (54, 17, 8, 8), (-52, -14, 8, 7), (41, -48, 9, 8), (-20, -50, 8, 6)], scraps=[(30, -6, .5, 40, 7, 4.4), (-27, 33, .5, 120, 6, 4), (12, 33, .5, 75, 6, 4), (-14, -36, .5, 20, 6, 4)])

def charred(c): c.lay(c.all, rgb(46, 38, 31), .95); c.col = c.col * (.55 + 1.1 * cloud(c.L * V(.25, 1, 1), 1.6, 3, 2))[:, None]; c.lay(.55 * step(.56, .70, cloud(c.P, .6, 5, 2)), rgb(128, 118, 106)); c.bare = c.all; c.lies -= .9
def broken(b, H):
    """What has come down and lies about"""
    ruin = b.state == 'ruin'
    for i, (x, y, q, *_) in enumerate(H['cinders']): litter(b, (x, y, YARD - .1), q, 9, (1., 2.6), (rgb(40, 35, 31), rgb(60, 51, 43)), .3, 60 + i, 38, .9, fine=1.)          # low charred lumps in the darkest places
    if ruin:                                                             # the roof of the left tower has fallen into it: earth and bricks, black, and its beams across them
        rubble(b, (-55.4, 43.6, 6.2), (8.6, 7.6), 3.6, 14, 31, rgb(150, 122, 82), (1.4, 3.4), 1.)
        b.rods([((-61.6, 37.4, 8.2), (-50.8, 47.6, 10.6)), ((-60.9, 49.2, 9.8), (-48.6, 41.4, 9.2)), ((-57.2, 36.6, 8.4), (-58.6, 49.8, 13.6)), ((-49.4, 49.6, 12.9), (-54.2, 38.2, 8.8)), ((-62, 44.6, 11.8), (-52.2, 43.4, 9.3))], .55, charred, 5)
    for i, (x, y, q, h) in enumerate(H['heaps']): rubble(b, (x, y, .5), q, h + .2, int(5 + q), i, rgb(214, 186, 124), (1, 2.8), .7 if ruin else .45)
    for i, (x, y, q, n) in enumerate(H['litter']): litter(b, (x, y, YARD), q, n, (.9, 2.4), seed=i + 3)
    scraps(b, [(x, y, z + YARD - .4, *q) for x, y, z, *q in H['scraps']], burnt=.5)
STATES = {'whole': CALM, 'damaged': HURT, 'ruin': RUIN}
def make(state='whole'):
    new = state.endswith('reload'); base = state.replace('reload', '').strip('_') or 'whole'; H = STATES[base]
    b = Building(mud(), base, pages=2, hidden=['LIGHT_PLANE01'] if base != 'whole' else []); b.soot = H['soot']; b.look |= dict(bright=1.03 if base == 'whole' else .95)
    yard(b, H); towers(b, H); bunker(b, H); goods(b, H); cistern(b, H); ramps(b); missiles(b, 'BILL' if new else 'WEAPONA'); broken(b, H); return b
