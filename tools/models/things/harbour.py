# Harbours: the quays and the pier with their railings, the deep docks of steel and concrete where warships lie, the red crane, the searchlight, and the cleat to which a ship is tied. All of them have one picture (works.py).
from things.works import *
from vehicles.debris import stones

PALE, GREY, DARK, RUST_, WEED, STEEL_ = rgb(132, 126, 115), rgb(128, 120, 109), rgb(52, 48, 43), rgb(122, 74, 48), rgb(52, 56, 40), rgb(74, 76, 76)


# ---------------------------------------------------------------- what the docks are painted with
def slab(f):
    """The walk on a quay: slabs of pale concrete, a kerb along the water (below), joints, a few old stains."""
    f.tone(PALE, .07, 9); f.lay(.35 * f.spots(.3, 7, 4, edge=.7), rgb(150, 138, 122)); g = np.random.default_rng(4); n = np.floor(f.x / 10).astype(int); f.col = f.col * (1 + .025 * g.uniform(-1, 1, 9)[n])[..., None]
    f.grid(every_x=10, wide=.15, dark=.82, light=1.05); f.times(1.08, step(2.3, 2.1, f.y)); f.seam(f.y - 2.3, .15, .7, 1.05); f.times(1.14, step(.55, .1, f.y)); f.times(.84, step(.9, 0, f.high - f.y)); f.lay(.3 * f.spots(.06, 2.4, 9, edge=.5), rgb(112, 100, 88))
def lip(f): f.tone(PALE * .93, .06, 7); f.times(1.16, step(f.high - .5, f.high - .15, f.y)); f.times(.66, step(.6, 0, f.y)); f.grid(every_x=10, wide=.14); f.runs(RUST_, .35, 1.6, 7, thin=.3)
def quay(f):
    """The wall of a quay from the water up: pitched stones with weed on them, concrete that is stained darker downwards, and above, upright, the beam on which the walk lies."""
    top = f.high - 7; f.tone(GREY * .98, .1, 8); f.lay(.5 * f.spots(.35, 9, 3, edge=.9, stretch=(1, .6)), rgb(112, 104, 92)); f.lay(.5 * step(top, top - 16, f.y + 2.4 * f.fog(5, 7)), rgb(84, 78, 66))
    who, edge = stones(f, 2.5 * f.k, 5); low = step(.5, -.25, (f.y - 9.6) / 3 + .9 * f.fog(4.5, 8)); c = np.array(rgb(118, 104, 82)) * (.62 + .66 * who)[..., None]; c = mix(c, WEED, .75 * step(7, 1.5, f.y + 2 * f.fog(4, 12))); c = c * (.4 + .6 * step(.02 * f.k, .24 * f.k, edge))[..., None]; f.col = mix(f.col, c, low)
    beam = f.y > top; f.col = np.where(beam[..., None], np.array(rgb(124, 112, 106)) * (1 + .08 * f.fog(5, 15) + .04 * f.fog(1, 16))[..., None], f.col); f.seam(f.y - top, .2, .5, 1.16); f.times(.78, step(top - 1.6, top, f.y) * ~beam); f.times(.7, np.exp(-((f.x % 10 - 5) / .14) ** 2) * beam); f.times(.5, step(f.high - 1.9, f.high, f.y))
    f.runs(rgb(66, 58, 48), .5, 12, 6, 2, top - .2, .7); f.runs(RUST_, .5, 5, 15, 5, f.high - 2, .35)
def pier(f):
    """Once around a leg of the pier, from the water up."""
    f.tone(GREY, .09, 5); f.lay(.7 * step(17, 5, f.y + 2 * f.fog(4, 3)), rgb(86, 78, 64)); f.lay(.85 * step(9, 3.5, f.y + 2.4 * f.fog(3, 5)), WEED * .9); f.lay(.5 * f.spots(.3, 1., 6, edge=.4) * step(9, 6, f.y), rgb(150, 140, 118)); [f.seam(f.y - y, .14, .7) for y in (8, 15.5)]; f.times(.55, step(f.high - 3.5, f.high, f.y)); f.runs(RUST_, .4, 7, 8, 3, 20, .4)
def platform(f):
    """The floor of the pier: large slabs, the older ones darker, oil where lorries stood, and two worn yellow lines that leave the edge free."""
    f.tone(rgb(88, 82, 75), .09, 14); g = np.random.default_rng(8); i, j = np.floor(f.x / 12.25).astype(int), np.floor(f.y / 13.5).astype(int); f.col = f.col * (1 + .08 * g.uniform(-1, 1, (9, 5))[i, j])[..., None]; f.grid(12.25, 13.5, wide=.17, dark=.8, light=1.04)
    for y, b in ((16, 1.6), (22.5, 1.6), (33, 1.7), (39.5, 1.7)): f.times(.9, np.exp(-((f.y - y - 2.2 * np.sin(f.x * .045 + y)) / b) ** 2) * (.5 + .5 * f.fog(12, int(y))))
    f.lay(.4 * f.spots(.07, 9, 6, edge=.7), rgb(70, 65, 58)); f.lay(.25 * f.spots(.16, 12, 7, edge=.8), rgb(134, 126, 112)); d = np.minimum(np.minimum(f.y, f.high - f.y), f.x); f.lay(.42 * step(.42, .2, np.abs(d - 3)) * (.45 + .55 * step(-.2, .5, f.fog(5, 9))), rgb(196, 158, 74)); f.times(.72, step(1.1, 0, np.minimum(d, f.wide - f.x)))
def rail(f):
    """Posts and three bars; between them one sees through."""
    f.tone(STEEL_, .1, 3); bar = np.zeros_like(f.x)
    for y, r in ((f.high - .33, .36), (3.3, .2), (1.6, .2)): bar = np.maximum(bar, step(r + .07, r - .07, np.abs(f.y - y))); f.times(1.35, np.exp(-((f.y - y - r * .5) / .14) ** 2))
    post = step(.5, .38, np.abs(f.x % 10 - 5)); foot = step(.62, .46, np.maximum(np.abs(f.x % 10 - 5) / 1.5, f.y / .8)); f.times(1.3, np.exp(-((f.x % 10 - 4.75) / .16) ** 2) * (bar < .5)); f.lay(.5 * f.spots(.16, 1.5, 4), RUST_); f.hole = 1 - np.maximum(np.maximum(bar, post), foot)
def handrail(f): f.tone(STEEL_ * 1.35, .08, 3); f.lay(.5 * f.spots(.16, 2, 4), RUST_)
def dark(f): f.tone(DARK * .8, .1, 3)

# What the deep docks are painted with
def yard(pale):
    def skin(f):
        """The floor of a dock, water below: large slabs, mended cracks, marks of tyres along the edge, dirt where ropes and bollards are."""
        f.tone(rgb(188, 181, 168) if pale else rgb(97, 90, 81), .06, 14); g = np.random.default_rng(5); i, j = np.floor(f.x / 12.5625).astype(int), np.floor((f.high - f.y) / 10.5).astype(int); f.col = f.col * (1 + .03 * g.uniform(-1, 1, (9, 6))[i, j])[..., None]
        f.lay((.42 if pale else .22) * f.spots(.22, 11, 6, edge=.8, stretch=(.5, 1)), rgb(146, 142, 130) if pale else rgb(80, 72, 64)); f.lay((.3 if pale else .2) * f.spots(.2, 8, 7, edge=.9), rgb(208, 200, 186) if pale else rgb(112, 104, 93))
        for q, n in ((f.x, 12.5625), (f.high - f.y, 10.5)): f.seam((q + n / 2) % n - n / 2, .17, .86 if pale else .84, 1.03)
        for k, (x, y, l, t) in enumerate(((14, 20, 9, .5), (52, 33, 12, -.3), (77, 17, 8, .9), (36, 12, 7, -.8))): d = (f.y - y) * np.cos(t) - (f.x - x) * np.sin(t) + .9 * f.fog(4, 20 + k); e = (f.x - x) * np.cos(t) + (f.y - y) * np.sin(t); f.lay(.2 * step(.26, .08, np.abs(d)) * step(l, l - 2, np.abs(e)), rgb(70, 64, 58))
        for y in (13.5, 18.5): f.times(.92, np.exp(-((f.y - y - .8 * np.sin(f.x * .06)) / .9) ** 2))
        f.lay(.55 * step(9.5, 5.5, f.y + 1.6 * f.fog(5, 9)) * (.55 + .45 * f.fog(6, 13)), rgb(96, 88, 78) if pale else rgb(62, 55, 48)); f.times(1.1, step(.7, .1, f.y))
    return skin
def coping(f): f.tone(rgb(182, 174, 160), .07, 7); f.times(1.14, step(f.high - .6, f.high - .15, f.y)); f.times(.7, step(.7, 0, f.y)); f.times(.66, np.exp(-((f.x % 12.5625 - .1) / .14) ** 2)); f.runs(RUST_, .45, 2.4, 6, thin=.35)
def shell(f):
    """The upper wall, which one sees: deep shade and green copper water below the edge, brackets of rusty steel, rust below each."""
    f.tone(rgb(176, 166, 154), .09, 7); f.lay(.45 * f.spots(.3, 6, 3, edge=.8), rgb(128, 118, 108)); f.runs(rgb(64, 84, 76), .7, 11, 3.2, 5, None, .8); f.runs(rgb(80, 72, 62), .5, 15, 6, 6, None, .7); f.lay(.72 * step(f.high - 4.6, f.high - .6, f.y + .8 * f.fog(3, 8)), rgb(50, 58, 54)); f.seam(f.y - .15, .2, .6, 1.1); f.times(.7, np.exp(-((f.x % 25.125 - 12.56) / .15) ** 2))
    for x, y, h in ((4.2, 8.2, 5), (17.4, 8.2, 5), (34, 8.2, 5), (46.2, 8.2, 5), (1.3, 2.9, 2.8), (21, 2.9, 2.8), (41, 2.9, 2.8)):
        f.lay(.6 * step(5.5, 0, y - f.y) * (f.y < y) * np.exp(-((f.x - x - .75) / .45) ** 2), RUST_); f.times(.6, f.box(x + .2, y - .5, x + 1.9, y + h - .3, .35)); f.lay(f.box(x, y, x + 1.5, y + h, .08), rgb(104, 62, 46)); f.times(1.4, f.box(x + .1, y + h - .45, x + 1.4, y + h, .1)); [f.times(.55, f.disc(x + .75, y + q * h, .26)) for q in (.25, .7)]
def deep(f):
    """The wall further down, to the water and below it."""
    f.tone(rgb(150, 142, 134), .1, 10); f.lay(.4 * f.spots(.35, 9, 3, edge=.9, stretch=(1, .5)), rgb(124, 114, 108)); f.runs(rgb(74, 84, 76), .6, 46, 6, 4, None, 1.3); f.times(.72, np.exp(-((f.x % 25.125 - 12.56) / .25) ** 2)); f.times(.78, np.exp(-((f.y % 14) / .3) ** 2))
    f.lay(.8 * step(44, 14, f.y + 9 * f.fog(9, 5)), rgb(58, 62, 52)); f.lay(.6 * step(20, 6, f.y + 6 * f.fog(7, 6)), rgb(34, 38, 34))
    for x, y in ((38.5, 59), (21, 14)): f.lay(.6 * f.box(x - .6, y - 9, x + 5.6, y, 1.6), rgb(110, 76, 62)); f.lay(f.box(x, y, x + 5, y + 15, .3), rgb(74, 44, 42)); f.lay(f.box(x, y + 11, x + 5, y + 15, .5), rgb(34, 26, 26)); f.times(1.25, f.box(x, y, x + .7, y + 15, .2))
def fender(f):
    """Ribs of a rubber cushion in a worn sea-green frame."""
    f.tone(rgb(76, 116, 116), .14, 3); w = 1.02; t = (f.x / w + .5) % 1 - .5; f.times(1.25, np.exp(-((t + .12) / .16) ** 2)); f.lay(.85 * step(.3, .42, np.abs(t)), rgb(28, 36, 38)); f.lay(.7 * f.spots(.25, 2, 4, stretch=(1, .4)), rgb(54, 58, 54)); f.lay(.6 * f.spots(.12, 1.6, 6), RUST_); edge = np.minimum(np.minimum(f.x, f.wide - f.x), np.minimum(f.y, f.high - f.y)); f.lay(step(.42, .3, edge), rgb(70, 92, 90)); f.times(1.25, step(f.high - .4, f.high - .1, f.y))
def timber(f): f.boards(f.high, rgb(122, 94, 58), ends=12.5, tone=.24, grain=.2); f.times(1.2, step(f.high - .4, f.high, f.y)); f.lay(.4 * f.spots(.2, 2.5, 4, stretch=(.3, 1)), rgb(64, 50, 34)); [f.lay(f.disc(x % f.wide, f.high / 2, .22), rgb(52, 48, 46)) for x in np.arange(3, 50, 6.25)]
def stop(f):
    """A wheel stop, red and white."""
    f.tone(rgb(198, 188, 176), .08, 3); f.lay(step(.45, .55, (f.x / 3.5 + .25) % 1) * step(1, .9, (f.x / 3.5 + .25) % 1), rgb(136, 54, 44)); f.lay(.6 * f.spots(.2, 1.4, 5), rgb(104, 78, 64)); f.times(1.15, step(f.high - .4, f.high - .1, f.y))
def iron(f):
    """Around a bollard, from its foot up: its white paint has held on the stem, its head is rust rubbed bright by ropes."""
    f.tone(rgb(128, 66, 48), .16, 2.5); f.lay(.8 * f.spots(.3, 2, 3), rgb(84, 48, 40)); stem = step(4.4, 4, f.y) * step(.5, .8, f.y); f.lay(.85 * stem * (1 - f.spots(.3, 1.6, 7)), rgb(188, 194, 186)); f.lay(.6 * step(.25, .1, np.abs(f.y - 2.3) - .5), rgb(146, 84, 58)); f.times(.7, step(.7, 0, np.abs(f.y - 4.1))); f.lay(.4 * f.spots(.2, 1.4, 11) * (f.y > 4.6), rgb(176, 124, 98)); f.times(1.15, step(6, 7, f.y))
def knob(f): f.tone(rgb(136, 74, 54), .14, 2); f.lay(.6 * f.spots(.3, 1.5, 3), rgb(88, 52, 42)); f.times(1.2, f.disc(2.4, 3.6, 1.1, .8))

# The crane, and the lamp
CRANE = rgb(192, 76, 54)
def girder(f):
    """A steel beam: light on its upper edge, a dark web between two flanges, bolts where its lengths meet, rust."""
    f.tone(CRANE, .09, 6, (.5, 1)); m = np.abs(f.y / f.high - .5); f.times(.8, step(.3, .24, m)); f.times(1.2, step(f.high - .5, f.high - .15, f.y)); f.times(.74, step(.4, 0, f.y)); g = f.x % 15 - 7.5; f.times(1.12, step(1.6, 1.5, np.abs(g))); f.seam(g, .1, .55, 1.1); [f.times(.6, f.disc(7.5 + 15 * i + dx, y, .17)) for i in range(4) for dx in (-1, 1) for y in (.55, f.high - .55)]
    f.lay(.6 * f.spots(.14, 2.6, 5, stretch=(.5, 1)), rgb(104, 56, 42)); f.lay(.3 * f.spots(.1, 3, 8, stretch=(.4, 1)), rgb(196, 112, 84))
def lattice(f):
    """What lies between both beams of the boom: cross bars, diagonals, and a grating to walk on along its middle."""
    f.tone(CRANE * .95, .08, 4); n = 8.; x = f.x % n; bar = step(.62, .5, np.abs(x - n / 2)); s = f.high / n; diag = np.minimum(np.abs((f.y - f.high * x / n)), np.abs(f.y - f.high * (1 - x / n))) / np.hypot(1, s); tie = step(.46, .34, diag); walk = step(2.9, 2.8, np.abs(f.y - f.high / 2)); f.hole = 1 - np.maximum(np.maximum(bar, tie), walk); f.lay(walk, rgb(150, 62, 46)); f.times(.8, walk * step(.3, .6, np.abs((f.x * 1.25) % 1 - .5) * 2)); f.times(1.25, step(.3, .15, np.abs(np.abs(f.y - f.high / 2) - 2.6))); f.times(1.15, bar * (1 - walk))
def burnt(paint):
    """The same after a fire: black in large ragged fields, brown between them."""
    def skin(f): paint(f); f.times(.74); f.lay(.45 * f.spots(.5, 12, 41, edge=.8), rgb(84, 48, 38)); f.lay(.7 * f.spots(.34, 11, 42, edge=.6), rgb(34, 27, 25))
    return skin
def ropes(f): f.tone(rgb(52, 48, 46), .1, 3); f.hole = 1 - sum(step(.3, .2, np.abs(f.x - q)) for q in (.5, 2.1, 4.9, 6.5))
def engine(kind):
    def skin(f):
        """The engine house: yellow corrugated steel. On its long side two doors and a row of slots, at its end a window."""
        base = rgb(204, 170, 64); f.tone(base, .07, 5); wave = np.sin(f.x / .74 * 2 * np.pi); f.col = f.col * (1 + .1 * wave * (1 if kind != 'roof' else .6))[..., None]; f.rim(.35, 1.15)
        if kind == 'side':
            for x in (4, 21): f.lay(f.box(x, .7, x + 4, 7.6, .07), base * .92); f.seam(np.maximum(np.abs(f.x - x - 2) - 2, np.abs(f.y - 4.1) - 3.5), .13, .5, 1); f.lay(f.disc(x + 3.3, 4, .2), rgb(60, 54, 44))
            f.lay(f.box(10, 3, 18.5, 7, .07), rgb(128, 108, 54)); f.times(.5, f.box(10.3, 3.3, 18.2, 6.7) * step(.35, .55, (f.y * 1.4) % 1))
        if kind == 'end': f.lay(f.box(3, 4, 11.5, 7.6, .08), rgb(120, 102, 56)); f.lay(f.box(3.4, 4.35, 7, 7.25, .08), rgb(48, 60, 66)); f.lay(f.box(7.5, 4.35, 11.1, 7.25, .08), rgb(56, 70, 76))
        if kind == 'roof': f.times(1.06); f.lay(f.box(5, 5, 9, 9.5, .1), rgb(140, 122, 66)); f.times(.6, f.box(5.5, 5.5, 8.5, 9, .1) * step(.4, .6, (f.x * 1.2) % 1)); f.lay(f.box(19, 4, 24, 10.5, .1), rgb(170, 146, 74)); f.seam(np.maximum(np.abs(f.x - 21.5) - 2.5, np.abs(f.y - 7.25) - 3.25), .14, .55, 1)
        else: f.lay(.6 * step(2.4, 0, f.y + .7 * f.fog(2, 4)), rgb(116, 92, 50)); f.runs(rgb(120, 74, 44), .5, 6, 3, 4, None, .3)
        f.lay(.45 * f.spots(.1, 2, 7), rgb(124, 80, 48))
    return skin
def drumside(f):
    """Once around the lamp: cooling slots below, a bright rim above."""
    f.tone(rgb(150, 156, 158), .07, 2); f.times(1.3, step(f.high - .5, f.high - .3, f.y)); f.seam(f.y - (f.high - .55), .07, .5, 1); slot = f.box(0, .35, f.wide, 1.15, .05) * step(.3, .4, np.abs((f.x / .78) % 1 - .5)); f.lay(.85 * slot, rgb(34, 36, 38)); f.times(.7, np.exp(-((f.x % (f.wide / 4) - .2) / .09) ** 2)); f.lay(.4 * f.spots(.08, .8, 5), RUST_)
def lens(f):
    """The glass, seen from above: a bright mirror behind it, and a cross of thin bars."""
    x, y = f.x - f.wide / 2, f.y - f.high / 2; r = np.hypot(x, y) / (f.wide / 2); f.tone(rgb(214, 222, 228), .03, 3); f.times(.84, np.exp(-((r - .62) / .12) ** 2)); f.times(.9, np.exp(-((r - .3) / .1) ** 2)); f.lay(.8 * step(.2, .1, np.hypot(x + .8, y - .9) / 1.6), rgb(252, 253, 252)); f.lay(.45 * step(.1, .05, np.minimum(np.abs(x), np.abs(y))), rgb(110, 116, 120)); f.lay(step(.84, .88, r), rgb(66, 70, 74)); f.times(1.9, step(.05, .02, np.abs(r - .93)))
def gear(f):
    """Plain grey steel for what carries the lamp; its right half is a case with a grille."""
    f.tone(rgb(142, 150, 154), .07, 1.5); f.rim(.12, 1.25); f.lay(.5 * f.spots(.1, .8, 4), RUST_); x = f.x - 2.1; f.seam(x, .05, .5, 1.2); f.lay(.9 * f.box(2.55, .5, 3.75, 1.6, .05) * step(.3, .5, np.abs((f.x / .36) % 1 - .5)), rgb(30, 32, 34)); f.lay(.8 * f.disc(1.6, 1.6, .17, .05), rgb(150, 46, 38))

SNOWY = dict(up=.34)          # the roof of the crane's engine house: snow lies closed from about .3 on, and of sand no more than a film
FLOOR = dict(up=.05)          # where one walks and drives: swept, so bare concrete on a snow map. At .1 single grains of snow still glitter on the dark floors
TILES = dict(slab=(60, 10.1, 8, slab, FLOOR), lip=(60, 1.9, 7, lip), quay=(60, 31.2, 6.5, quay), pier=(24, 23, 6.5, pier), platform=(98, 54, 5.5, platform, FLOOR), rail=(60, 5.7, 8, rail, dict(rough=.7)), handrail=(30, .7, 8, handrail, dict(rough=.6, up=.3)), dark=(4, 4, 6, dark),
             pale=(100.5, 42.7, 5, yard(True), FLOOR), dull=(100.5, 42.7, 5, yard(False), FLOOR), coping=(50.25, 2.8, 6, coping), shell=(50.25, 17.2, 7, shell), deep=(50.25, 84, 3, deep), fender=(12.24, 6.6, 9, fender), timber=(50, 2.2, 7, timber, dict(up=.5)), stop=(17.5, 1.9, 9, stop, dict(up=.3)), iron=(12, 7.6, 9, iron, dict(rough=.75)), knob=(6, 6, 9, knob, dict(rough=.7, up=.3)), iron_d=(12, 7.6, 6, burnt(iron)), knob_d=(6, 6, 6, burnt(knob)),
             girder=(60, 2.7, 8, girder, dict(rough=.7)), lattice=(40, 12, 8, lattice, dict(rough=.75)), ropes=(7, 16, 6, ropes), side=(29.6, 9.6, 7, engine('side')), end=(14.6, 9.6, 7, engine('end')), roof=(29.6, 14.6, 6, engine('roof'), SNOWY), girder_d=(60, 2.7, 8, burnt(girder)), side_d=(29.6, 9.6, 5, burnt(engine('side'))), end_d=(14.6, 9.6, 5, burnt(engine('end'))), roof_d=(29.6, 14.6, 5, burnt(engine('roof')), dict(up=.5)), drumside=(18.8, 2.1, 18, drumside, dict(rough=.5)), lens=(6, 6, 18, lens, dict(rough=.3)), gear=(4.2, 2.1, 22, gear, dict(rough=.55)))
PAGE = Page('harbour', 1024, TILES)


# ---------------------------------------------------------------- quays
TOP, UNDER, BEAM = 31.7, 29.8, 22.8          # how high one walks, the lower side of the walk, and where the wall begins to lean
SLANT = .5 ** .5                             # of a corner's slanting piece: all its widths, so that it meets its neighbours

def fence(w, *way):
    """A railing along places (x, y), water on its right: seen from both sides, with a handrail that one sees from above."""
    for a, b in zip(way, way[1:]):
        n = np.cross(unit(V(*b, 0.) - V(*a, 0.)), (0, 0, 1)); p = lambda q, s, z: V(*q, z) + n * s; t = TOP + 5.55
        for s, c, e in ((.16, a, b), (-.16, b, a)): w.run(p(c, s, TOP), p(e, s, TOP), p(e, s, t), p(c, s, t), 'rail', round_=5)
        w.run(p(a, .34, t + .05), p(b, .34, t + .05), p(b, -.34, t + .05), p(a, -.34, t + .05), 'handrail', round_=5)
def quays(w, way, scale=None, lean=None, walk=None):
    """Quays along places (x, y) of the line on which the railing stands, water on its right. scale: how wide each is against the usual. lean: how far its foot stands out. walk: which of them one walks on; who ends a quay has none."""
    P = [V(*q) for q in way]; N = [V(d[1], -d[0]) for d in (unit(b - a) for a, b in zip(P, P[1:]))]; many = len(N); scale, lean, walk = scale or [1] * many, lean or [8.] * many, walk or [1] * many
    def at(i, off, z):
        """Where the corner i lies, off[k] out from the line of the quay k."""
        k = [q for q in (i - 1, i) if 0 <= q < many]; return V(*(P[i] + (N[k[0]] * off[k[0]] if len(k) == 1 else np.linalg.solve(np.array([N[q] for q in k]), [off[q] for q in k]))), z)
    for i in range(many):
        j, u = i + 1, 30. if np.linalg.norm(P[i + 1] - P[i]) < 31 else 0.; out, back, foot = [2.4 * q for q in scale], [-7.7 * q if r else 2.4 for q, r in zip(scale, walk)], [q * r for q, r in zip(lean, scale)]; line = [0.] * many
        if walk[i]: w.run(at(i, out, TOP), at(j, out, TOP), at(j, back, TOP), at(i, back, TOP), 'slab', None, u)
        w.run(at(i, out, UNDER), at(j, out, UNDER), at(j, out, TOP), at(i, out, TOP), 'lip', None, u); w.run(at(i, line, BEAM), at(j, line, BEAM), at(j, line, UNDER), at(i, line, UNDER), 'quay', (24.2, 31.2), u); w.run(at(i, foot, -.1), at(j, foot, -.1), at(j, line, BEAM), at(i, line, BEAM), 'quay', (0, 24.2), u)

def shade(w, x0, x1, y0, y1):
    """What throws the shadow of a quay: its walk and its wall. A railing throws none: its panes would throw that of a board."""
    at = (x0 + x1) / 2, (y0 + y1) / 2; w.cast((x1 - x0 - .2, y1 - y0 - .2, TOP - BEAM - .2), (*at, BEAM + .1)); w.cast((x1 - x0 - 3, y1 - y0 - 3, BEAM + .3), (*at, .05))
def straight(half, parts):
    def make(): w = Work(PAGE, parts, holes=True); way = [(0, half), (0, -half)]; quays(w, way); fence(w, *way); shade(w, -2.3, 7.7, -half, half); return w
    return make
def ending(side):
    """A quay that ends at the far side of Y (1) or at the near one (-1): its wall and its railing go round the corner."""
    def make():
        w = Work(PAGE, ['DOCK01', 'RAILING01'], holes=True); way = [(7.8, 27.6), (0, 27.6), (0, -30)] if side > 0 else [(0, 30), (0, -27.6), (7.8, -27.6)]; quays(w, way, lean=[0, 8.][::side], walk=[0, 1][::side]); fence(w, *way); shade(w, -2.3, 7.7, -30, 30); return w
    return make
def corner(long, parts, outside):
    """Two quays that meet, with a slanting piece between them. outside: the water lies round the corner; else within it."""
    def make():
        w = Work(PAGE, parts, holes=True); way = [(long, 7.7), (0, 7.7), (-7.7, 0), (-7.7, -long)] if outside else [(7.9, long), (7.9, 0), (0, -7.9), (-long, -7.9)]; quays(w, way, (1, SLANT, 1)); fence(w, *way); a, b = ((-10, 0), (0, 10)) if outside else ((5.6, 15.6), (-15.6, -5.6)); shade(w, *a, *((-long, 0) if outside else (0, long))); shade(w, *((0, long) if outside else (-long, 0)), *b); return w
    return make
def jetty():
    """A wide pier on six legs, and the quay from which it goes out."""
    w = Work(PAGE, ['DOCK', 'RAILING'], holes=True); quays(w, [(54, 57.9), (46.3, 57.9), (46.3, -57.9), (54, -57.9)], lean=(0, 8, 0), walk=(0, 1, 0)); x0, x1, y = -56., 44., 30.
    w.quad([(x0 + 3, 3 - y, TOP), (x1, 3 - y, TOP), (x1, y - 3, TOP), (x0 + 3, y - 3, TOP)], 'platform', (0, x1 - x0 - 3), (0, 54))
    for a, b, c, d in (((x0, -y), (x1, -y), (x1, 3 - y), (x0 + 3, 3 - y)), ((x1, y), (x0, y), (x0 + 3, y - 3), (x1, y - 3)), ((x0, y), (x0, -y), (x0 + 3, 3 - y), (x0 + 3, y - 3))): w.run((*a, TOP), (*b, TOP), (*c, TOP), (*d, TOP), 'slab', (0, 3)); w.run((*a, UNDER), (*b, UNDER), (*b, TOP), (*a, TOP), 'lip')
    for a, b in (((x0 + 2.4, 2 - y), (x1 + 2, 2 - y)), ((x1 + 2, y - 2), (x0 + 2.4, y - 2)), ((x0 + 2.4, y - 2), (x0 + 2.4, 2 - y))): w.run((*a, BEAM), (*b, BEAM), (*b, UNDER), (*a, UNDER), 'quay', (24.2, 31.2))
    for x in (-48.9, -5.9, 37):
        for q in (-23.9, 23.6): w.tube((x, q, 0), (x, q, 22.9), [(0, 3.75), (1, 3.75)], 6, 'pier')
    fence(w, (54, 57.9), (46.3, 57.9), (46.3, 28), (-53.2, 28)); fence(w, (-53.2, -28), (46.3, -28), (46.3, -57.9), (54, -57.9)); shade(w, 44, 54, -60, 60); w.cast((99, 58, 8.7), (-5.5, 0, BEAM + .2)); [w.cast((6.4, 5.4, 23.2), (x, q, .1)) for x in (-48.9, -5.9) for q in (-23.9, 23.6)]; return w


# ---------------------------------------------------------------- deep docks
def bollard(w, at, lean=0): w.tube(at, V(*at) + V(.25 * np.cos(lean), .25 * np.sin(lean), 5.8), [(0, 1.9), (.1, 1.5), (.55, 1.4), (.73, 2.75), (.9, 2.8), (1, 1.7)], 7, 'iron', (None, 'knob'), 20 * lean)
def box_of(w, x0, x1, y0, y1, z0, z1, paint): w.box((x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, z0), paint)
def dock(floor, bollards, stops, below=True):
    """A hundred steps of dock, water at the near side of Y: cushions for ships on the wall, a beam of wood along the edge, wheel stops and bollards behind it."""
    def make():
        w = Work(PAGE, ['MILITDKSTRGHT']); walls(w, -50, 50.25, -20, 20, below); w.quad([(-50, -22.7, 16.5), (50.25, -22.7, 16.5), (50.25, 20, 16.5), (-50, 20, 16.5)], floor, flip=floor == 'pale' and not below); edge(w, (-50, -22.7), (50.25, -22.7)); edge(w, (50.25, -22.7), (50.25, 20)); edge(w, (-50, 20), (-50, -22.7)); edge(w, (50.25, 20), (-50, 20))
        for x0, x1, z0 in ((-28.3, -16.1, 4.7), (16.4, 28.6, 5.9)): box_of(w, x0, x1, -23.6, -20, z0, z0 + 6.5, 'fender')
        for x0, x1 in ((-47, -31), (-7.6, 8.4), (32, 48)): low(w, (x0, -20, -.5), (x1, -20, -.5))
        box_of(w, 50.2, 54.2, -14.5, -5, 4.6, 11.2, 'fender'); w.bar((-50, -19.5, 17.05), (50.25, -19.5, 17.05), 2.3, 1.1, 'timber', 'timber', 'tyY')
        for a, b in stops: stop_at(w, (a, -16), (b, -16))
        for i, (x, y) in enumerate(bollards): bollard(w, (x, y, 16.4), i + .5)
        return w
    return make
def walls(w, x0, x1, y0, y1, below):
    for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
        w.run((*a, -3.5), (*b, -3.5), (*b, 13.7), (*a, 13.7), 'shell')
        if below: w.run((*a, -87.5), (*b, -87.5), (*b, -3.5), (*a, -3.5), 'deep')
def edge(w, a, b): w.run((*a, 13.7), (*b, 13.7), (*b, 16.5), (*a, 16.5), 'coping')
def low(w, a, b): """A long low cushion, a wall behind it."""; w.bar(V(*a) + unit(np.cross(V(*b) - V(*a), (0, 0, 1))) + V(0, 0, 1.3), V(*b) + unit(np.cross(V(*b) - V(*a), (0, 0, 1))) + V(0, 0, 1.3), 2, 2.6, 'fender', 'fender', 'tyb')
def stop_at(w, a, b): """A wheel stop whose ends are cut off aslant."""; d = V(*b, 0.) - V(*a, 0.); w.box((np.linalg.norm(d), 1.9, 2.3), (*(V(*a) + V(*b)) / 2, 16.45), ('stop', 'stop', 'stop'), turned(('z', np.degrees(np.arctan2(d[1], d[0])))), lid=.35)
def dock_corner(floor):
    """Where the dock turns: water at the near side of both X and Y."""
    def make():
        w = Work(PAGE, ['MILITDKCRNR']); walls(w, -18.2, 21.8, -20, 20, True); p = [(-20.8, -22.7), (21.8, -22.7), (21.8, 20), (-20.8, 20)]; w.quad([(*q, 16.5) for q in p], floor, (20, 62.6))
        for a, b in zip(p, p[1:] + p[:1]): edge(w, a, b)
        box_of(w, 5.5, 14.9, -23.6, -20, 4.6, 11.2, 'fender'); box_of(w, -22, -18.2, -13, -3.5, 4.6, 11.2, 'fender'); low(w, (-18, -20, -.5), (-1.3, -20, -.5)); low(w, (-18.2, 15.3, -.5), (-18.2, 2.7, -.5))
        w.bar((-20.5, -19.5, 17.05), (21.8, -19.5, 17.05), 2.3, 1.1, 'timber', 'timber', 'tyY'); w.bar((-17.9, 20, 17.03), (-17.9, -18.4, 17.03), 2.3, 1.05, 'timber', 'timber', 'tyY'); stop_at(w, (-16.3, -16.9), (-.5, -16.9)); stop_at(w, (-15.3, -3.2), (-15.3, -15.2)); bollard(w, (-13.3, 1.1, 16.4), 1); bollard(w, (2.7, -14.2, 16.4), 2.4); return w
    return make
def filler(floor):
    def make():
        w = Work(PAGE, ['MILITDKFLLR']); walls(w, -22.7, 20, -20, 22.6, True); p = [(-22.7, -20), (20, -20), (20, 22.6), (-22.7, 22.6)]; w.quad([(*q, 16.5) for q in p], floor, (57, 99.7))
        for a, b in zip(p, p[1:] + p[:1]): n = V(b[1] - a[1], a[0] - b[0]) / 42.7 * .12; edge(w, V(*a) + n, V(*b) + n)
        return w
    return make


# ---------------------------------------------------------------- the crane, the lamp
def crane(hurt=False):
    """It loads ships: a boom high over the water, held by rods from two frames, its engine house on it. hurt: the frames lean and the boom has come down on one side, the house has slid along it, the hook lies on the ground."""
    def make():
        w = Work(PAGE, ['BOX03', 'RAIL01'] if hurt else ['BOX02', 'OBJECT01', 'OBJECT02', 'RAILING'], holes=True); _d = '_d' * hurt; steel = 'girder' + _d; g = lambda a, b, wide=2.6, high=2.7, **k: w.bar(a, b, wide, high, steel, **k); rod = lambda a, b: w.bar(a, b, 1.5, 1.5, steel, sides='tyY', v=(.8, 2.3))
        deck = (lambda y: 48.8 - .229 * y) if hurt else lambda y: 60.7; front, back = ((-24.9, 76), (37.3, 82.8)) if hurt else ((-29.6, 81.4), (29.6, 102.1)); y0, y1 = (-70.7, 91.7) if hurt else (-71.5, 95.3)
        for s in (1, -1):
            for y, (ty, tz), half in ((-29.6, front, 5.6), (29.6, back, 6.6)): h = deck(y); g((s * 14.8, y, 0), (s * 14.8, y, h + 1.2), 3, 3, v=(0, 2.7)); g((s * 14.4, y, h + 1), (s * half, ty, tz), 2.4, 2.6)
            g((s * 14.8, -28, deck(-28)), (s * 14.8, 28, deck(28)), 2.8, 3); g((s * 6.7, y0, deck(y0)), (s * 6.7, y1, deck(y1)), 2, 3, ends=steel)
            rod((s * 6.5, front[0], front[1]), (s * 6.5, -56, deck(-56))); rod((s * 6.5, *front), (s * 6.5, *back)); hurt or rod((s * 6.5, *back), (s * 6.7, 70.5, deck(70.5))); rod((s * 15.2, -28, deck(-28) - 2), (s * 15.2, 28, 24 if not hurt else 22))
        for y, z, half in ((front[0], front[1], 6.9), (back[0], back[1], 7.9)): g((-half, y, z), (half, y, z), 2.6, 3, ends=steel)
        for y in (-29.6, 0, 17.5, 29.6): g((-14, y, deck(y)), (14, y, deck(y)), 2.4, 2.5)
        for y in (y0, y1): g((-5.8, y, deck(y)), (5.8, y, deck(y)), 2, 2.6)
        a, b = (y0 + 1, y1 - 1); w.run((6, a, deck(a) + .4), (6, b, deck(b) + .4), (-6, b, deck(b) + .4), (-6, a, deck(a) + .4), 'lattice', back=True, round_=5); lean = turned(('x', -12.9)) if hurt else None; y = 5.5 if hurt else -20.7
        w.box((29.6, 14.6, 9.9), (0, y - (2 if hurt else 0), deck(y) + 1.3), ('roof' + _d, 'end' + _d, 'side' + _d), lean)
        if hurt: w.box((9, 8, 3.4), (0, 13, 0), steel, turned(('z', 24), ('x', 7)), lid=1.6); g((3, 30, .9), (11, 40, 1.1), 1.8, 2)
        else:
            w.box((13.4, 8.8, 3.2), (0, 81.4, 56.1), 'girder'); w.box((11.6, 11.6, 3.6), (0, 81.6, 37), 'girder', turned(('z', 45)), lid=2.6)
            for t in (0, 90): c = turned(('z', 45 + t)) @ V(3.5, 0, 0); w.quad([V(-c[0], 81.5 - c[1], 40.5), V(c[0], 81.5 + c[1], 40.5), V(c[0], 81.5 + c[1], 56.5), V(-c[0], 81.5 - c[1], 56.5)], 'ropes', back=True)
        return w
    return make

def searchlight():
    """An army's lamp: a drum in a yoke that stands on a plate, with its two cases beside it. The drum turns, and the game's own beam comes out of it by night."""
    w = Work(PAGE); w.on('BASE'); w.tube((0, 0, .1), (0, 0, .75), [(0, 3.45), (1, 3.3)], 8, 'gear', (None, None), 22.5); w.quad([(-2.6, -2.6, .75), (2.6, -2.6, .75), (2.6, 2.6, .75), (-2.6, 2.6, .75)], 'dark')
    for y in (-.95, .95): w.box((1.9, 1.85, 1.9), (-4.25, y, .2), 'gear')
    for s in (1, -1): w.each([put((0, 3.15 * s, .2), turned(('z', 90 - 90 * s)))], lambda: yoke(w))
    w.on('LIGHT'); w.tube((0, 0, 2.35), (0, 0, 4.45), [(0, 2.2, .1), (.3, 2.85, .3), (1, 2.95)], 12, 'drumside', ('dark', 'lens')); return w
def yoke(w):
    """One arm of the yoke, wide below, its flat side to +Y."""
    a = [(-1.75, .22, 0), (1.75, .22, 0), (.62, .22, 3.9), (-.62, .22, 3.9)]; b = [(x, -.22, z) for x, y, z in a]; w.quad([a[1], a[0], a[3], a[2]], 'gear', (0, 2), (0, 2)); w.quad([b[0], b[1], b[2], b[3]], 'gear', (0, 2), (0, 2)); w.quad([a[1], a[2], b[2], b[1]], 'gear', (0, 2), (0, .4)); w.quad([a[3], a[0], b[0], b[3]], 'gear', (0, 2), (0, .4)); w.quad([a[2], a[3], b[3], b[2]], 'gear', (0, 1), (1.6, 2.1))
def cleat(hurt=False):
    """Two bollards that lean away from each other, on a plate. hurt: one has been torn off and lies beside it."""
    def make():
        w = Work(PAGE, ['PMCLETE_D' if hurt else 'PMCLETE']); d = '_d' * hurt; w.box((10.8, 3.6, .4), (0, 0, 0), 'knob' + d)
        for s in (1, -1): a, b = ((-5.3, 5, .9), (-.9, 4.2, 1.9)) if hurt and s < 0 else ((s * 2.9, 0, .2), (s * 4.9, 0, 4.7)); w.tube(a, b, [(0, 1.15), (.5, 1.2), (.72, 1.85), (1, 1.75)], 7, 'iron' + d, ('knob_d' if hurt else None, 'knob' + d))
        return w
    return make

LONG = ((-48.5, -32), (-22, -5), (5.2, 22), (32.8, 49.4)); ENDS = ((-50, -33), (-28, -23), (24, 29), (33, 50)); APART, CLOSE = ((-26.5, -13.2), (26.7, -12.6)), ((-3.6, -14.6), (8.8, -15.2)); D1 = ['DOCK01', 'RAILING01']; D2 = ['DOCK01', 'RAILING02']
ALL = {'searchlight': searchlight, 'pmdock01': jetty, 'pmdock02': straight(48.4, ['DOCK', 'RAILING']), 'pmdock03': ending(1), 'pmdock04': ending(-1), 'pmdock05': corner(60.3, D1, True), 'pmdock06': corner(60.1, D2, False), 'pmdock07': straight(4.8, ['DOCK', 'RAILING']), 'pmdock08': corner(10, D2, False), 'pmdock09': corner(10.3, D1, True),
       'cbmilitdckclndk': dock('dull', APART, LONG), 'cbmilitdckstrdk': dock('dull', CLOSE, ENDS), 'cbmilitdckcln': dock('pale', APART, LONG, False), 'cbmilitdckstr': dock('pale', CLOSE, ENDS), 'cbmilitdckcrnr': dock_corner('pale'), 'cbmilitdckcrnrd': dock_corner('dull'), 'cbmilitdckfllr': filler('pale'), 'cbmilitdckfllrd': filler('dull'),
       'pmcrane': crane(), 'pmcrane_d': crane(True), 'pmclete': cleat(), 'pmclete_d': cleat(True)}
