# The grass huts of the jungle: a long open hall on posts (cbgrashut1), a small hut (cbgrashut2), a round one (cbgrashut3) and a long house on a platform (cbgrashut4), each below a heavy roof of straw in layers.
from houses.village_parts import *

# Straw, fresh, old and the oldest: as it is, bleached by the sun, in its hollows, and the gaps between the stalks
GOLD, HONEY, TOAST = (rgb(206, 158, 46), rgb(236, 208, 118), rgb(168, 106, 18), rgb(92, 64, 18)), (rgb(174, 122, 50), rgb(218, 184, 122), rgb(140, 80, 24), rgb(66, 41, 18)), (rgb(116, 72, 27), rgb(212, 170, 108), rgb(86, 44, 13), rgb(30, 18, 10))
REED, RED = rgb(146, 130, 88), rgb(128, 74, 50)                           # panels of reed, and the poles of their frames
def reed(seed=3): return lambda c: (staves(REED, .85, seed)(c), c.lay(.45 * step(.48, .7, cloud(c.P * V(1, 1, .4), .5, seed + 7, 2)), rgb(74, 58, 40)), np.multiply(c.col, (.8 + .2 * step(-.5, 4, c.z))[:, None], out=c.col))

def lit_door(wide, high, mat=.46, much=.85):
    """A mat before a door, `mat` of its width: by night a soft amber light comes out at both its sides, strongest in the middle of its height, and lies weakly on the mat and the frame"""
    def paint(c, u, v): d = np.abs(u - wide / 2) - mat * wide / 2; planked(rgb(122, 74, 50), 1.2)(c, u, v); c.lay(step(-.1, .2, d), rgb(44, 32, 22)); h = v / high; c.glow = c.glow + rgb(255, 158, 58) * (much * (np.exp(-((d - .5) / .62) ** 2) + .30) * np.exp(-((h - .42) / .36) ** 2))[:, None]; c.lies -= 1
    paint.still = True; return paint
def hall(b, w):
    """cbgrashut1: walls to the breast, open above, six posts at each end, torches before it"""
    hit = w['walls']; knit = woven(rgb(146, 98, 74), 6, pale=rgb(178, 140, 112)); b.stack(box(-15, 15, -25, 25), [(1.2, 0), (2.2, 0)], planked_floor(BARK * 1.2), w=.1, fine=.5)
    for x, y, high, paint, fine in ((14, 24, 6.4, knit, .7), (12.5, 22.5, 13, black, .25)):
        c = [(x, -y), (x, y), (-x, y), (-x, -y)]; [b.wall(p, q, high, 1.5, paint=paint, fine=fine, bites=hit.get(i, ()) if paint is knit else (), inside=black if hit else None) for i, (p, q) in enumerate(zip(c, c[1:] + c[:1])) if not (hit and paint is black)]
    b.poles([((x, y, 6.4), (x, y, 12.8)) for x in (-14, 14) for y in np.linspace(-24, 24, 7)] + [((x, y, 6.4), (x, y, 12.8)) for x in (-4.7, 4.7) for y in (-24, 24)], .5, cane(RED)); b.poles([((x, -24.6, z), (x, 24.6, z)) for x in (-14.1, 14.1) for z in (6.5, 9.6)] + [((-14.6, y, z), (14.6, y, z)) for y in (-24.1, 24.1) for z in (6.5, 9.6)], .4, cane(RED))
    b.poles([((x, y, -2), (x, y, 12.6)) for y in (-27.5, 27.5) for x in (-11.5, 0, 11.5)], 1.05, lambda c: (c.lay(c.all, rgb(98, 88, 78), .95), c.lay(.6 * step(.5, .7, cloud(c.P * V(1, 1, .2), .6, 4, 2)), rgb(62, 52, 44))), 7); b.poles([((x, y, -2), (x, y, 2)) for y in (-16, -8, 0, 8, 16) for x in (-13.5, 13.5)], .7, BARK, 5)
    return [(12.4, 19.4, 34.6, 11), (15.2, 15.5, 29.5, 10), (18.2, 11.6, 25, 8.4), (21.6, 6.4, 20.4, 5.2), (23.5, 1.3, 16.2, 1.3)], (6, 18, 6), GOLD, [(22.8, 12.4, 18.4, (0, 0)), (22.8, -12.2, 18.4, (0, 0))], (8.3, -20.5, 19.6, 4.6)
def small(b, w):
    """cbgrashut2"""
    c = [(6.9, -11.6), (6.9, 11.6), (-6.9, 11.6), (-6.9, -11.6)]
    for i, (a, e) in enumerate(zip(c, c[1:] + c[:1])): b.framed(a, e, (.4, 8.6), reed(i), 5 if i % 2 == 0 else 3, ('\\   /', '\\ /', '\\/ \\/', '/ \\')[i], rails=(0, .52, 1), paint=cane(RED), openings=[(13.9, .2, 4., 7., dark, .5)] if i == 2 else (), **w['wall'](i))
    return [(8.1, 7.8, 13.1, 3.8), (10.2, 6.4, 11.9, 3.4), (12.8, 3.6, 10.5, 2.5), (14.7, .8, 9.7, .8)], (4, 10, 5), HONEY, [(-9.2, 5.9, 11.7, (0, 0))], None
def round_hut(b, w):
    """cbgrashut3"""
    r, n = 12.2, 12; c = [(r * math.cos(t), r * math.sin(t)) for t in np.radians(np.arange(n) * 360 / n + 27)]      # its door only glows, as people know it, and throws no light on the sand
    for i, (a, e) in enumerate(zip(c, c[1:] + c[:1])): b.framed(a, e, (.4, 12.6), reed(i % 3), 1, '/\\ /\\/ \\/ /\\'[i], rails=(0, .5, 1), paint=cane(RED), openings=[(3.16, .2, 5., 9.6, lit_door(5., 9.6, .42, .62), .5)] if i == 7 else (), **w['wall'](i))
    return [(12.2, 14.9, 14.9, 14.9), (14.6, 11.3, 11.3, 11.3), (17.6, 7.2, 7.2, 7.2), (20.3, 2.9, 2.9, 2.9), (21.5, .7, .7, .7)], (1, 1, 13), HONEY, [], (8.3, 4.1, 16.2, 5.2)
def long_house(b, w):
    """cbgrashut4: on a platform of boards, with thick posts before its walls"""
    b.stack(box(-11.2, 11.2, -24.2, 24.2), [(-3, 0), (1.7, 0)], planked_floor(BARK * 1.25), w=.15, fine=.7); c = [(8.8, -21.6), (8.8, 21.6), (-8.8, 21.6), (-8.8, -21.6)]
    for i, (a, e) in enumerate(zip(c, c[1:] + c[:1])): b.framed(a, e, (1.9, 11.2), reed(i), 9 if i % 2 == 0 else 4, ('\\/ /  \\ \\/', '\\/\\/', '\\/ /  \\ \\/', '/\\/\\')[i], rails=(.06, .5, 1), paint=cane(RED), openings=[(21.6, 1.7, 4.8, 7.6, lit_door(4.8, 7.6, .7, .3), .5)] if i == 0 else [], low=1., **w['wall'](i))
    b.poles([((x, y, 1), (x, y, 11.2)) for x in (-10.2, 10.2) for y in (-21.5, -7.5, 7.5, 21.5)], 1., lambda c: (c.lay(c.all, rgb(88, 88, 88), .95), c.lay(.6 * step(.5, .7, cloud(c.P * V(1, 1, .2), .6, 4, 2)), rgb(58, 56, 54))), 7)
    return [(10.3, 14., 26.4, 6), (12.8, 11., 24.3, 5.4), (16., 6.9, 21.4, 4.), (18.9, 2.6, 18.9, 2.2), (20.1, .9, 18., .9)], (5, 18, 5), TOAST, [(20., 15.2, 14.6, (0, 0)), (20., -15.2, 14.6, (0, 0))], None
def planked_floor(base): return lambda c: (planks(base, 1.5, level=True)(c), c.lay(.4 * step(.5, .7, cloud(c.P, .2, 4, 3)), BARK * .7))

# What is hit. bites: holes in the roof as it was (x, y, z, radius); sunk: how far all has come down, at places (x, y), also at its edge: where smoke rises it lies just below; fires: soot, (x, y, z, radius) where it is then; walls: for each side (way along it, height, radius); leans: as `racked`; down: torches that lie
def rim(x, y, *d): return [(a * x, e * y, k) for (a, e), k in zip(((1, -1), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0)), d)]      # how far its edge comes down, from its right corner ahead on round by the right, behind and the left
def ring(r, *d): return [(r * math.cos(t), r * math.sin(t), k) for t, k in zip(np.arange(8) * np.pi / 4, d)]
WOUNDS = dict(
    cbgrashut1=dict(damaged=dict(bites=[(-6, 0, 22.4, 3.2)], fires=[(-6, .5, 19, 9), (0, -15, 19, 7.5), (9, -27, 12, 7.5), (13, 11, 16, 6), (-4, 26, 15, 6)], down=1,
                                 sunk=rim(22, 38, 5, 5, 2.5, 1.6, 2.5, 2, 2, 1.5) + [(22, -15, 3.2), (-22, -15, 2), (22, 20, .5), (-22, 20, 1), (5, -24, 5), (-6, -24, 4.5), (0, -15, 5.4), (-4, -13, 5.6), (0, -6, 4.4), (-6, 0, 3.8), (6, -1, 3), (0, 8, 2), (0, 18, .6), (9, -12, 3.6), (-10, -8, 1.4), (9, 12, 1.4), (-3, 26, 3), (8.4, -28, 5.4)]),
                    ruin=dict(bites=[(-7.7, 0, 21.6, 4.2), (6.7, -2.6, 22, 3.6), (9, -30.5, 14.8, 5.6), (1.5, 19.5, 22.4, 3.5)], fires=[(0, -18, 19, 11), (2.5, 17, 19.5, 10), (-7.7, 0, 8, 7), (7, -3, 8, 6.5), (9, -28, 9, 6.5), (-15, 20, 10, 5)], walls={0: [(24, 6, 10)], 2: [(24, 6, 10)], 1: [(20, 6, 4)], 3: [(22, 6, 6)]}, leans=(.02, .01), down=2,
                              sunk=rim(22, 38, 7, 6.2, 2.5, 11, 6, 2.4, 1, 11) + [(18, -28, 8), (0, -27.6, 5.6), (-14, -28, 4), (16, -14, 8), (4, -17, 5), (0, -20, 4.2), (-10, -20, 3.6), (-17, -14, 4.5), (20, -8, 9), (10, -7, 11), (0, -7, 14), (-10, -7, 11), (7, -2.5, 16), (-7.7, 0, 15.4), (0, 7, 11.5), (10, 7, 9), (-10, 7, 9.5), (-20, 7, 9), (15, 14, 2), (4, 15, 3.8), (-5, 14, 6), (-15, 14, 7), (22, 20, 1), (0, 21, 3.2), (-10, 21, 5.6), (-22, 22, 6), (-3, 26, 2.6), (6, -14.4, 7.6), (-3.6, -14.6, 8)])),
    cbgrashut2=dict(damaged=dict(bites=[(5.6, -2.4, 11.9, 2.1)], fires=[(6, -2.5, 8.5, 5), (-4.5, -7, 8, 4.5), (-5, 13, 9, 3.5)], down=0, sunk=rim(11, 16, 1, 3.5, 5, 3.4, 0, 0, 0, 3.8) + [(5, -6, 3.5), (0, -8, 6), (-4, -8, 6.4), (0, -3, 5), (6, -2.4, 4.4), (0, 1, 4), (-5, -4, 5), (-6.4, 1.5, 3.4), (0, 6, 1.2), (5, 6, 2.2), (0, 11, .2), (-5, 7, 1)]),
                    ruin=dict(bites=[(4.6, .2, 12.6, 2.6), (-4, -9, 12.9, 2.4)], fires=[(5, 0, 5, 6), (-4, -8, 5, 6), (2, 11, 11, 5)], walls={0: [(12, 8, 4)], 2: [(18, 7, 5)]}, leans=(.05, .03), down=1,
                              sunk=rim(11, 16, 1, 4, 6.6, 6.4, .5, 1, .5, 5) + [(-11, 6, 4), (6, -8, 3.4), (5, 0, 8.3), (6, 5.5, 6.8), (2, -8, 5.8), (3, -3.5, 7.8), (4, 1.5, 8.6), (-1, -4, 8.6), (-1, 0, 9), (-4, -9, 8.6), (-4.8, -.6, 8), (-6.5, -11, 6.8), (0, 4, 7), (-5, 5, 5), (1, 10, 3.6), (6, 9, 4), (1.4, -9, 4.8), (4.6, 12.6, 2), (-3.5, 9.5, 3.4)])),
    cbgrashut3=dict(damaged=dict(bites=[(8.5, -6, 15.6, 2.4)], fires=[(8.5, -6, 13, 6.5), (-9.5, 7, 13.5, 5), (10, 6.5, 10.5, 5)], down=0, pipe=1, sunk=ring(19, 1.5, 1.6, 0, 0, 0, 0, 0, .4) + [(10, 0, 5), (10.6, 6.2, 4), (8.6, -7, 3.4), (5, 0, 6.6), (5, -5, 4.4), (0, 0, 3), (-5, 5, 3.5), (-5, -5, 2), (0, 7.5, 2), (0, -7, 1.5), (-10, 0, 1.5), (-9.8, 7.2, 1.2), (5, 9.5, 1.6)]),
                    ruin=dict(bites=[(1.6, .2, 20.6, 4.), (9, -10, 13.6, 2.6)], fires=[(1.5, 0, 10, 8.5), (9, -9.5, 8, 5.5), (-8.5, 7, 12, 5), (11, 7, 7.5, 5)], walls={10: [(3, 11, 4)], 1: [(3, 11, 4.5)]}, leans=(-.02, .03), down=0, pipe=1,
                              sunk=ring(19, 7.5, 6.8, 4, 3, 4, 3, 4, 6.6) + [(12, -3, 7.2), (11, 6.2, 7), (9, -10, 7), (8, 0, 6.6), (4, -7, 5), (0, -9, 5), (-5, -9, 6.5), (-10, -5, 5), (-10, 4, 4), (-8, 6.8, 4.4), (-1, 9, 4.5), (4, 10.6, 5.2), (2, 0, 11.6), (-1.5, .8, 11.4), (0, -4, 9.5), (0, 4, 8.5), (6, 4, 7)])),
    cbgrashut4=dict(damaged=dict(bites=[(8.6, 2.8, 15, 2.5), (-7.8, -5, 15.8, 2.5)], fires=[(8.5, 2.5, 12, 6.5), (-8, -5, 12, 6.5), (-4, -22, 15, 6)], down=1, sunk=rim(17, 30, 0, 0, 0, 3, 1, 1, .5, 3.6) + [(17, -12, 2), (17, 12, 1.5), (-17, -14, 2.5), (10, -6, 5), (8.6, 2.7, 4.6), (5, -6, 3.8), (4, 3, 3.4), (0, -18, 4.6), (0, -12, 6), (0, -6, 7), (0, 0, 6), (0, 8, 5), (0, 16, 2.5), (-7.8, -5, 5), (-5, 8.4, 3.6), (-10, 8, 3), (-4, -22.6, 1.2), (5, -18, 3), (-5, -16, 3)]),
                    ruin=dict(bites=[(.6, -.8, 20, 5), (8.6, 2.7, 15, 3), (8.5, -9.6, 15, 2.6)], fires=[(.5, -1, 8, 12), (-9, -4.5, 8, 6), (9, -6, 8, 7.5), (1, 20, 9, 7.5), (-4, -23, 14, 6)], walls={0: [(12, 9, 5), (30, 9, 6)], 2: [(28, 9, 6)]}, leans=(-.02, .02), down=1,
                              sunk=rim(17, 30, 1, 1, 1, 6, 6, 7.6, 7.6, 6.6) + [(17, -12, 5.5), (17, 12, 7.4), (-17, 12, 5.5), (-17, -12, 4.5), (-4.4, -22.6, 2), (8, -18, 4), (0, -18, 6), (-8, -18, 3.5), (8.5, -9.8, 7.4), (0, -12, 10), (-8, -12, 5.6), (6, -5, 10), (0, -5.5, 13), (-4, -3, 12), (-9, -5, 8.4), (8.5, 2.7, 9), (.8, 0, 12.8), (-8, 2, 9), (5, 10, 10), (0, 12, 11), (-6, 11, 9.2), (4, 19.5, 10.4), (-1, 19.5, 11.2), (-7, 19, 8)])))
LOW = dict(cbgrashut4=2.4)                                               # below this height nothing comes down

LOOSE = dict(cbgrashut1='PLANE01,PLANE02,PRISM01,ROOF,A PRISM01,DAMAGE BITS03,A FLOOR,DAMAGE BITS04,FLOOR,TRANS,OBJECT02', cbgrashut2='OBJECT02,PLANE02,ROOF,A OBJECT02,DAMAGE BITS03,TRANS,DAMAGE BITS04,DAMAGE BITS05,DAMAGE BITS06', cbgrashut3='CBGRASHUT3_S,CONE02,PIPE,ROOF,DAMAGE BITS03,DAMAGE BITS04,OBJECT01', cbgrashut4='OBJECT01,PLANE01,PLANE02,ROOF,DAMAGE BITS03,ROOF01,A ROOF,TRANSPARENT WAL,DAMAGE BITS04,DAMAGE BITS05,DAMAGE BITS06')
BAGS = dict(cbgrashut1='SNDBG,SNDBG01,SNDBG02,SNDBG_D,SNDBG_D01,SNDBG_D02')
POINTS = dict(cbgrashut1=896, cbgrashut4=896, cbgrashut3=768, cbgrashut2=768)
HUTS = dict(cbgrashut1=hall, cbgrashut2=small, cbgrashut3=round_hut, cbgrashut4=long_house)
def make(house, state):
    w = dict(fires=(), bites=(), sunk=(), walls={}, leans=(0, 0), down=0, pipe=0) | WOUNDS[house].get(state, {}); hurt, hit = state != 'whole', w['walls']; w['wall'] = lambda i: dict(bites=hit.get(i, ()), inside=black if hit else None)
    if state == 'rubble': return fallen(house)
    b = House(house, state, reed(), LOOSE[house], BAGS.get(house, 'SNDBG,SNDBG_D'), w['fires'], POINTS.get(house, 512) - 64 * (state == 'ruin' and house == 'cbgrashut1'), brown=1.); b.cuts = 7. * hurt; b.on('body', lean=racked(*w['leans'])); begun = b.now(); rings, around, tones, torches, pipe = HUTS[house](b, w); tones = tuple(t * (dict(damaged=1.06, ruin=1.3)[state] if house == 'cbgrashut1' else 1.12) for t in tones) if hurt else tones; b.thatch(rings, around, tones, w['bites'], **(dict(shag=.2) if house != 'cbgrashut1' else dict(shag=.05, fringe=.34) if state == 'ruin' else dict(shag=.07) if hurt else dict(shag=.12)))
    X, Y = rings[0][1] + 2, rings[0][2] + 2
    if pipe and not w['pipe']: b.stovepipe(*pipe)
    b.cast.append(solid([np.c_[rounded(a - .5, e - .5, min(r, a - .5), (1, 1, 3)), np.full(16, z)] for z, a, e, r in rings], 0))
    if w['sunk']: b.sag(begun, hollow(w['sunk']), LOW.get(house, 1.4), rings[0][0])      # roof and walls give way together
    b.on('body')
    for i, (x, y, high, _) in enumerate(torches): b.torch(x, y, high) if i >= w['down'] else b.torch(x, y, 3.8, (-5. if i else 2., (-.8 if i else .7) * high))
    b.casts(rounded(11, 11, 11, (1, 1, 3)) if house == 'cbgrashut3' else box(-6.5, 6.5, -11, 11) if house == 'cbgrashut2' else box(-9, 9, -20, 20), (-2, rings[0][0]))
    if hurt:
        more = state == 'ruin'; k = X / 16; spots = [(X - 1, -Y * .3, 5, 7), (-X * .2, Y - 1, 7, 4), (-X + 1, Y * .35, 4, 7)] + [(X * .7, Y * .7, 6, 6), (-X * .7, -Y * .8, 6, 5)] * more
        for i, (x, y, rx, ry) in enumerate(spots): rx, ry = rx * min(k, 1.1), ry * min(k, 1.1); b.cinders((x, y), (rx, ry), i + 1, .5 + .5 * more); b.wreck((x, y, .3), (rx, ry), 6 + 4 * more, i + 3, (2, 5.5 * min(k, 1.)), .6 + .6 * more, mats=more); b.tuft((x + 1, y - 1, .2), 3. * k, tones, i)
        if pipe: b.pipe([(X - 3, Y * .5, .6), (X - 1.2, Y * .5 + 3, .7)], .55, IRON * 1.7, flanges=False)
    return b

def hollow(sunk):
    """For `House.sag`: what has come down by so much at these places (x, y, how far); the outermost lie beyond its edge"""
    return folded(sunk, around(np.array(sunk, float)[:, :2] + np.random.default_rng(1).uniform(-1e-3, 1e-3, (len(sunk), 2))))

def fallen(house):
    """The roof lies on the ground as a ring of burnt straw, in it ash, and out of it the posts stick"""
    rings, around, tones = dict(cbgrashut1=([(.3, 19.4, 34.6, 11), (4.6, 15.5, 30.5, 10), (6.8, 12, 26.5, 8), (5., 9, 23, 7), (1.6, 6.5, 20.5, 5)], (6, 18, 6), GOLD), cbgrashut2=([(.3, 9., 13.9, 4), (3., 7.2, 12, 3.6), (4.4, 5, 9.7, 3), (3, 3.4, 8, 2), (1, 2.2, 6.5, 2)], (4, 10, 5), HONEY), cbgrashut3=([(.3, 15.6, 15.6, 15.6), (4.2, 12., 12., 12.), (6.4, 8.8, 8.8, 8.8), (4.8, 6, 6, 6), (2., 4, 4, 4)], (1, 1, 13), HONEY), cbgrashut4=([(1.3, 13.6, 26.2, 6), (4.6, 11, 24, 5.4), (6.4, 8.4, 21.3, 4.), (4.8, 6, 19, 3), (2.4, 4, 17, 2)], (5, 18, 5), TOAST))[house]; X, Y = rings[0][1], rings[0][2]; g = np.random.default_rng(7); n = round((X + Y) / 5)
    bites = [(X * .95 * math.cos(t), Y * .95 * math.sin(t), 2., (3 + X * .22) * q) for t, q in ((.5, 1.1), (2.3, .9), (3.6, 1.2), (5.2, 1))] + [(-5, -6.6, 5., 3.4)] * (house == 'cbgrashut3'); fires = [(X * .2, Y * .5, 4, X * .5), (-X * .2, -Y * .5, 4, X * .5), (X * .8, -Y * .5, 3, X * .35), (-X * .8, Y * .2, 3, X * .35)]; b = House(house, 'rubble', reed(), LOOSE[house], '', fires, POINTS.get(house, 512), brown=1.)
    if house == 'cbgrashut4': b.stack(box(-11.2, 11.2, -24.2, 24.2), [(-3, 0), (1.5, 0)], planked_floor(BARK * 1.25), w=.15, fine=.6)
    b.thatch(rings, around, tuple(t * .62 for t in tones), bites, is_open=True); b.heap((0, 0, 0), (X * .74, Y * .82), 4.2, debris((rgb(122, 94, 70), rgb(92, 68, 50), rgb(72, 54, 42), rgb(140, 116, 92), rgb(104, 82, 66)), 2.2), 2, fine=.7); b.wreck((0, 0, 2.4), (X * .6, Y * .7), n * 4, 3, (3, 7), 1.6, mats=3); posts = [(X * .72 * math.cos(t), Y * .74 * math.sin(t)) for t in np.arange(n) * 2 * np.pi / n + .3]
    b.poles([((x, y, -1), (x + g.uniform(-2, 2), y + g.uniform(-2, 2), g.uniform(5, 10.5))) for x, y in posts], .55, cane(rgb(70, 50, 40)), 5)
    for i, (x, y, *_) in enumerate(bites): b.cinders((x, y), (X * .32, X * .3), i + 3, .5); b.wreck((x, y, .3), (X * .3, X * .3), 6, i + 8, (2, 5), .6, mats=1)
    b.cast.append(solid([np.c_[rounded(a - 1, e - 1, min(r, a - 1), (1, 1, 3)), np.full(16, z)] for z, a, e, r in rings[:3]], 0)); return b
