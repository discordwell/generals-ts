# What stands on the Overlord with his gattling cannon: two bundles of six barrels on a post, with their boxes of cartridges, over a low armoured foot.
from vehicles.overlord_parts import *

REPLACES, DAMAGED = 'nvovrlrd_g', 'nvovrlrd_gd'
SIDES, HIGH = ((1, 3.1), (2, -3.2)), 7.8; BRIGHT = used(coat(rgb(186, 190, 194), rgb(208, 212, 216), rgb(160, 164, 170), .3), rgb(226, 228, 230), .6, .12); BOX = used(coat(rgb(214, 188, 130), rgb(230, 206, 152), rgb(186, 160, 108), .2), rgb(238, 220, 172), .6, .3); BOX_RIM = rgb(184, 154, 100)

def make(hurt=False):
    v, lean, tilt = Giant(main, ring=(3.6, 0)), None, None; v.look.update(RIDES)
    if hurt: v.hits, v.haze = [(-4, 1, 2, 2.9, .9), (1.4, 2.6, 9, 2.2, 0), (2.5, -5.2, 5, 2, 0), (6, -2.4, 1.6, 2, 0)], .5; v.look['bright'] = .94; lean = about_((3.6, 0, 1), ('x', 1.5)); tilt = lean @ about_((2, 0, 7), ('y', 3))
    v.on('GATTLING01')
    def foot(c): main(c); top = c.N[:, 2] > .9; joint(c, np.where(top, c.x + 2.4, 9)); rivets(c, [(x, y, 2.1) for x in (-1.6, 6.3) for y in (-1.9, 1.9)], .24); c.lay(.5 * top * step(-2.4, -2.6, c.x), CREAM * .9)
    casemate(v, [(8, 2.6), (7, 3.6), (-6.6, 3.6), (-7.6, 2.6), (-7.6, -2.6), (-6.6, -3.6), (7, -3.6), (8, -2.6)], [(-.3, 0), (1.5, .6), (2.1, 1.2)], [(x, s * 3.3, 2.6, s * 90) for x in (-3.4, 3.4) for s in (1, -1)] + [(-7.3, 0, 1.9, 180), (7.7, 0, 1.9, 0)], foot)
    for y in (1, -1): lid(v, put((-4.6, y * 1.1, 2.05)), .85)
    v.round([(1.9, 2.3), (2.5, 2.3), (2.5, 1.5)], put((3.6, 0, 0), UP), dark, 18)
    v.on('TURRET01', turns=True, lean=lean)
    v.hull([(1, 8.2), (3.2, 8.2), (6, 2.2), (2.4, 2.2)], [.95, .95, 1.35, 1.35], dark); v.round([(-1.25, .8), (1.25, .8), (1.25, 0)], put((2.2, 0, 7.4), LEFT), IRON * .7, 12)
    v.on('TURRETEL', turns=True, lean=tilt)
    v.box((1, 3.4), (-2.2, 2.2), (7.1, 8.5), main, top=.15); v.box((.9, 2.5), (-.7, .7), (8.4, 9.3), dark, top=.15); plate(v, (2.5, 0, 8.9), (.5, .28), framed(GLASS, .12), deep=.08)
    def crossed(c): BOX(c); side = np.abs(c.LN[:, 2]) < .5; c.col = c.col * (1 + .75 * side)[:, None]; h = np.abs(np.abs(c.a - 2.2) / 1.8 - np.abs(c.c - 4.9) / 1.2) * 1.2; joint(c, np.where(c.LN[:, 2] > .8, np.abs(np.abs(c.b) - 4.05) - .8, 9), wide=.07); c.lay(step(.34, .26, c.edge), BOX_RIM); c.lay(step(.2, .1, h) * (np.abs(c.LN[:, 1]) > .8), BOX_RIM)
    def breech(c): BRIGHT(c); back = c.LN[:, 0] < -.8; c.col = c.col * (1 + .45 * back)[:, None]; joint(c, np.where(back, np.hypot(c.b, c.c) - 1.3, 9), wide=.07); c.lay(back * band(.16, .5, np.abs(c.b), .05) * band(.45, 1.02, np.abs(c.c), .05), BLACK)
    def housing(c): BRIGHT(c); joint(c, c.a - 1.2, c.a - 3.5, wide=.08); c.lay(band(1.7, 2.9, c.a, .06) * band(-.34, .34, c.b, .06) * (c.c > 0), BLACK)
    for _, y in SIDES:
        s = np.sign(y); v.round([(.3, 1.5), (.5, 1.66), (4, 1.66), (4.25, 1.4), (4.25, 0)], put((0, y, HIGH)), housing, 16); v.add(solid([[(x, r * math.sin(q), r * math.cos(q)) for q in np.radians(np.arange(6) * 60 + 30)] for x, r in ((0, 1.5), (.35, 1.68))], .1), breech, put((0, y, HIGH)))
        v.add(solid([[(x, y, z) for x, y in ((.4, 2.4), (4, 2.4), (4, 5.6), (.4, 5.6))] for z in (3.65, 6.25)], .14), crossed, FLIP if s < 0 else None)
    for n, y in SIDES:
        bent = tilt @ about_((4.3, y, HIGH), ('y', 5)) if hurt and n == 1 else tilt; v.on(f'BARREL0{n}', turns=True, lean=bent); a = np.radians(np.arange(6) * 60 + 30)
        v.round([(4.2, .36), (12.1, .33), (12.1, .18), (11.9, 0)], [put((0, y + .92 * math.cos(q), HIGH + .92 * math.sin(q))) for q in a], lambda c: (BRIGHT(c), c.lay(.25 * step(11.2, 12, c.a), WARM * .8), c.lay(step(.22, .16, np.hypot(c.b, c.c)) * (c.a > 11.8), DARK)), 7, w=.05)
        v.round([(4.1, 1.34), (5.3, 1.34), (5.5, 1.2), (5.5, 0)], put((0, y, HIGH)), IRON * 1.1, 14); v.round([(5.4, .42), (11.5, .42), (11.5, 0)], put((0, y, HIGH)), DARK, 6, w=0, fine=.4); v.round([(11, 0), (11, 1.3), (11.35, 1.3), (11.35, 0)], put((0, y, HIGH)), IRON * 1.1, 14, w=.05)
        v.on(f'HOUSECOLORUP0{n}', turns=True, lean=bent); v.round([(8.9, .6), (8.9, 1.38), (10.3, 1.38), (10.3, .6)], put((0, y, HIGH)), army, 14, w=.08)
    return v
