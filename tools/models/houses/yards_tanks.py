# The tanks at the edge of towns: what is in each is known by its form and colour. Gas lies in a white tank with a blue stripe, or hangs pale yellow in a ball on eight legs; water stands in a wide cream basin with a pipe round it, or in waves of grey sheet on a wooden table; oil stands high and white in two steps with a black rail; poison lies in a stained tank with a red stripe, and green runs out of it.
# They blow up when they are shot at, so a hit one is black with soot and has given way, but is still this tank.
from houses.yards_parts import *

CHAR_ = rgb(24, 21, 19)
PALE, BLUE, RED, SLIME, PIPE, VALVE = rgb(230, 228, 222), rgb(58, 76, 132), rgb(156, 42, 34), rgb(96, 190, 44), rgb(206, 192, 168), rgb(120, 62, 40)
FADED_RED = rgb(150, 60, 50)

def works(state, size=512, gain=1., hit=1.):
    """gain: how much brighter, whole; hit: how much beside that when it is hit. Both measured in a match beside the original"""
    b = Works(concrete(rgb(140, 136, 128), (8, 8)), state, size); b.look |= dict(dusty=.25, rim=.14); b.look['bright'] *= gain * (hit if b.hurt or b.down else 1); return b
def wheel(b, places, r=1.1, paint=VALVE): b.share(lathe([(0, r * .55), (.12, r), (.5, r), (.62, r * .5), (.62, 0)], 9, .08), iron(paint, .4), [put(p, UP) for p in places], fine=.8)
def saddle(b, x, y, z, wide, thick=2.6, lean=None, coat=None):
    """What a lying tank rests on: a block of concrete with a wider foot"""
    held = b.lean; b.on('body', lean=lean); grey = coat if coat is not None else concrete(rgb(128, 124, 116), ()); b.stack([(x - thick / 2, y - wide / 2), (x + thick / 2, y - wide / 2), (x + thick / 2, y + wide / 2), (x - thick / 2, y + wide / 2)], [(-1.5, .5), (.9, .5), (.9, 0), (z, 0)], grey, w=.2); b.lean = held

# ---------------------------------------------------------------- gas that lies
def gas_lying(state):
    hurt = state != 'whole'; fires = [(14, 0, 2, 11, 16), (-9, 9, 17, 8, 7), (4, 2, 18, 7, 6), (-20, 3, 6, 7, 10), (22, 8, 12, 7, 6)] if hurt else []
    b = works(state, gain=.84, hit=1.18); r = 8.5; y = 6.; pipe_ = around_tube(PIPE, 2); brown = iron(OLDBROWN, .6)
    skin = burnt(steel(PALE, r, 45, 3, stripe=(11, 32, -1.2, 2.5, BLUE), rust=1.05, colour=rgb(156, 78, 44)), fires, much=.86); drop = 3.2 if hurt else 0
    boiler(b, (-22, y, 12.2), (23.2, y, 12.2 - drop), r, skin, dents((8, 2, 18, 9, 2.6), (20, 8, 15, 8, 1.8), (-12, 0, 9, 7, 1.2), rough=.35) if hurt else None)
    saddle(b, -17.5, y, 6.4, 11.5); saddle(b, 19, y, 6.4 - drop, 11.5, lean=put((19, y, 0), turned(('y', 8 if hurt else 0))) @ put((-19, -y, 0)))
    b.round([(-1.2, 1.9), (1., 1.9), (1., 2.3), (1.5, 2.3), (1.7, 1.2), (1.7, 0)], put((16.6, y, 20.3 - drop), UP), brown, 12, w=.12); wheel(b, [(16.6, y, 22 - drop)] if not hurt else [], .8)
    if not hurt: b.tube([(-23.4, 6.4, -.5), (-23.4, 6.4, 20.6), (-22.6, 6.4, 21.4), (-14, 6.4, 21.4), (-13.2, 6.4, 20.6), (-13.2, 6.4, 19)], .5, brown, 7, fine=.6)
    else: b.tube([(-23.4, 6, -.5), (-24.4, 5, 20.4)], .5, brown, 6, fine=.6); b.tube([(-21.6, 7.6, 23), (-16, 7.2, 21), (-12.6, 6.6, 19.6), (-12.6, 6.6, 17.5)], .5, brown, 6, fine=.6)
    # The pump beside it: a slab, two risers with their wheels, pipes between them and into the tank
    b.slab(rect(-12, 10, -12.4, -2.2), .7, 2., lambda c, f=concrete(rgb(84, 98, 122), (), seed=4, stain=0): (f(c), c.lies.__isub__(.85)), w=.2); z = (lambda q: q - .5) if hurt else (lambda q: q)
    b.tube([(-10.5, -7.2, .5), (-10.5, -7.2, z(8.2))], .62, brown, 7); b.tube([(8.6, -7.2, .5), (8.6, -7.2, z(8.2))], .62, brown, 7); wheel(b, [(-10.5, -7.2, z(8.1)), (8.6, -7.2, z(8.1))])
    for path in ([(-10.5, -7.2, 2.1), (-10.5, -11, 2.1), (8.6, -11, 2.1), (8.6, -7.2, 2.1)], [(-10.5, -7.2, z(5.3)), (-10.5, -4.2, z(5.3)), (8.6, -4.2, z(5.1)), (8.6, -7.2, z(5.3))], [(-10.5, -7.2, z(6.9)), (-10.5, -8.9, z(6.9)), (8.6, -8.9, z(6.4)), (8.6, -7.2, z(6.9))]): b.pipe(path, .45, pipe_, 6, False)
    b.pipe([(-3, -2.8, .4), (-3, -2.8, 5.4), (8.4, -2.8, 5.4), (8.4, .6, 5.4)] if not hurt else [(-3, -2.8, .4), (-3, -2.8, 5.4), (4.4, -3.2, 4.9)], .5, around_tube(rgb(178, 96, 44), 5), 7); b.pipe([(-6, -11.4, 2.1), (-6, -14.4, 2.1), (4.6, -14.4, 2.1), (4.6, -14.4, -2)], .5, pipe_, 6, False)
    if not hurt: danger(b, (23.0, y, 11), 0, 1.9); danger(b, (-21.8, y - 1.6, 11), 180, 1.9)
    else: heaps(b, rgb(104, 98, 92), ((19, -2, .2), (6, 4), 1.2, 9), earth=rgb(64, 56, 50), size=(.8, 2.2)); gla.scraps(b, [(-14, -5, .3, 30, 5, 3), (17, 16, .3, 100, 5, 3)], 4, (PALE * .7, PALE * .5))
    return b

# ---------------------------------------------------------------- gas in a ball
BALL, HIGH_ = (1.2, 7.), 34.2
def gas_ball(state):
    hurt = state != 'whole'; x, y = BALL; fires = [(-14, -12, 30, 12, 14), (14, 26, 30, 13, 12), (20, -2, 20, 11, 20), (-6, 12, 56, 10, 5), (-20, 20, 18, 9, 10), (10, -16, 50, 8, 6)] if hurt else []
    b = works(state, 768, 1.15, 1.04); YELLOW, BELT = rgb(222, 212, 164), rgb(122, 78, 48); rx, rz = 27.4, 25.9
    def skin(c):
        u, v, w = (c.x - x) / rx, (c.y - y) / rx, (c.z - HIGH_) / rz; a = np.arctan2(v, u) / (2 * np.pi); c.lay(c.all, YELLOW, .6); blotch(c, 1.06, .92, .05, 4)
        for h in (-.62, -.05, .5, .84): c.col = c.col * (1 - .16 * np.exp(-((w - h) / .009) ** 2))[:, None]
        n = np.where(np.abs(w) < .5, 14, np.where(np.abs(w) < .84, 10, 6)); d = np.abs(a * n - np.round(a * n)) / n * 2 * np.pi * np.sqrt(np.clip(1 - w * w, 0, 1)) * rx; c.col = c.col * (1 - .13 * np.exp(-(d / .25) ** 2))[:, None]
        run = cloud(np.c_[np.cos(a * 2 * np.pi) * 5, np.sin(a * 2 * np.pi) * 5, w * .9], 1., 6, 3); c.lay(.42 * step(.48, .68, run) * step(.9, .2, w), rgb(168, 140, 74)); c.lay(.45 * step(.56, .70, run) * step(0, -.5, w), rgb(138, 92, 52)); c.lay(.30 * step(-.5, -.95, w), rgb(116, 100, 62)); c.lay(.28 * step(.4, .9, w) * step(.45, .65, cloud(c.P, .12, 8, 3)), rgb(170, 148, 90))
        c.col = c.col * (1.12 - .34 * np.clip(c.N[:, 2], 0, 1))[:, None]; c.lies -= .72; sooted(c, fires)
    t = np.linspace(-np.pi * .47, np.pi / 2, 14 if not hurt else 18); rows = [(HIGH_ + rz * math.sin(q), max(rx * math.cos(q), .02)) for q in t]; fall = dents((14, -12, 50, 14, 4.2), (-16, 22, 44, 12, 3.), (22, 14, 30, 11, 2.6), (-4, 4, 60, 9, 2.), rough=.5) if hurt else None
    b.add(skinned(rows, 30, put((x, y, 0), UP), fall), skin); [casts_round(b, x, y, [(HIGH_ + rz * math.sin(q), rx * math.cos(q) * .97) for q in np.radians((-62, -30, 0, 30, 62, 84))], 16)]
    legs = iron(rgb(118, 76, 50), .5); ring = [(x + 25.6 * math.cos(q), y + 25.6 * math.sin(q)) for q in np.radians(np.arange(8) * 45 + 2)]
    b.share(lathe([(-1.5, 1.15), (28, 1.15), (30, .5)], 9, 0), legs, [put((*p, 0), UP) for p in ring], fine=.7); b.share(lathe([(-.6, 2.), (.8, 2.), (1., 1.4)], 9, .1), concrete(rgb(140, 134, 124), ()), [put((*p, 0), UP) for p in ring], fine=.6)
    b.add(lathe([(-.7, 24.6), (-.7, 26.1), (.7, 26.1), (.7, 24.6)], 32, .1), legs, put((x, y, 20), UP), fine=.5)
    bars(b, [((*ring[i], lo), (*ring[(i + 1) % 8], hi)) for i in range(8) for lo, hi in ((2.5, 18.5), (18.5, 2.5)) if not (hurt and i in (2, 6) and lo < 9)], .5, legs)
    # Up round it by stairs: eight pieces, the same way as in the original
    gone = (1,) if hurt else (); path = [(-22.8, 2., .3), (-22.8, -11., 20.6), (-22.6, -14.6, 20.6), (-18.6, -15.8, 21.), (-5.4, -23.3, 36.3), (3.2, -23.3, 36.3), (18., -16.2, 46.), (20.6, -13., 46.), (20.6, .6, 54.8), (20.6, 3.8, 54.8), (17.4, 3.8, 55.2), (8.4, 3.8, 60.4)]
    dark = iron(rgb(72, 54, 46), .5); stairway(b, path, 5.4, 4., dark, gone=(0, 3) if hurt else (), open_=((9, 0), (1, 0), (2, 0), (8, 1)) and ())
    if hurt: stairway(b, [(-30, 4, .6), (-24, -10, 3.2)], 5.4, 3.4, dark, M=put((0, 0, 0), np.eye(3))); stairway(b, [(-17, -20, 1.), (-8, -26, 9.)], 5.4, 3.6, dark)
    for dx, dy in ((-5.4, -.6), (8.2, -.6), (-5.4, 14.4), (8.2, 14.4)): bars(b, [((dx, dy, 53.5), (dx, dy, 60.4))], .8, dark)
    b.box((-5.9, 8.7), (-1.1, 14.9), (59.5, 60.3), lambda c: (dark(c), c.lay(.5 * np.maximum(ridges(c.x, 1.6), ridges(c.y, 1.6)) ** 2 * (c.N[:, 2] > .5), DARK * .5), c.lay(.35 * (c.N[:, 2] > .5), rgb(132, 122, 110))), w=.15)
    guard(b, [(8.5, .9, 60.3), (8.5, -.9, 60.3), (-5.7, -.9, 60.3), (-5.7, 14.7, 60.3), (8.5, 14.7, 60.3), (8.5, 6.7, 60.3)], 4.1, 4.6, dark, .42); b.round([(0, 2.2), (1.6, 2.2), (2.2, 1.2), (3.2, 1.2), (3.4, 0)], put((-1, 9, 60.2), UP), iron(rgb(150, 60, 40), .4), 10, w=.15)
    b.tube([(x, y, 9), (x, y, 1.6), (x + 9, y, 1.6), (x + 9, y, -1)], 1.1, iron(YELLOW * .8, .5), 7); b.casts([(-5.9, -1.1), (8.7, -1.1), (8.7, 14.9), (-5.9, 14.9)], (59.5, 60.3))
    if hurt: heaps(b, rgb(108, 100, 84), ((-14, -14, .2), (7, 5), 1.6, 9), ((18, 22, .2), (6, 5), 1.3, 7), earth=rgb(66, 58, 50), size=(.9, 2.6)); gla.scraps(b, [(8, -22, .4, 20, 6, 4), (-22, 26, .4, 120, 6, 4)], 4, (YELLOW * .6, YELLOW * .45))
    return b

# ---------------------------------------------------------------- water on a table
def water_tower(state):
    hurt = state != 'whole'; b = works(state, 768, .70, .74); WAVES, TIMBER = rgb(116, 114, 110), rgb(98, 76, 50); wood = planks(TIMBER, 1.9, 4, level=False); beam = lambda c: (c.lay(c.all, TIMBER * .92, .9), blotch(c, 1.12, .84, .5, 4), c.lay(.3 * step(3, 0, c.z), rgb(70, 58, 42)))
    T = put((11.5, 0, 18.7), turned(('y', -15.5))) @ put((-11.5, 0, -18.7)) if hurt else np.eye(4); fires = [(-10, -6, 20, 9, 16), (4, 10, 30, 8, 8), (-2, -4, 42, 8, 3), (-9, 7, 14, 7, 6)] if hurt else []; z0, z1, n = 19.8, 42.2, 13; h = (z1 - z0) / n
    rows = [(z0, 9.1)] + [(z0 + h * (k + q), 9.2 + 1.3 * (k + q) / n + s) for k in range(n) for q, s in ((.25, .22), (.75, -.22))] + [(z1, 10.55)]
    def sheet(c):
        u = ((c.lz - z0) / h) % 1; sheet_metal(WAVES, .30, 6, 1.1)(c); c.lay(.5 * step(.52, .68, cloud(c.P * V(1, 1, .3), .22, 7, 3)) * step(z1, z0, c.lz), rgb(150, 102, 84)); crest = .5 + .5 * np.sin(u * 2 * np.pi); c.col = c.col * (.13 + .62 * step(.08, .72, crest))[:, None]; c.lay((.80 if not hurt else .76) * step(.76, .99, crest) * (.55 + .45 * cloud(np.c_[np.arctan2(c.b, c.c) * 3.2, 0 * u, c.lz * .04], 1., 9, 2)), rgb(246, 234, 216) if not hurt else rgb(214, 178, 160)); c.rough = np.where(crest > .7, .38, c.rough); c.lay(.35 * step(z0 + 6, z0, c.lz), rgb(92, 74, 60)); joints(c, (11.3, np.arctan2(c.b, c.c) * 10.3, 0), dark=.35, wide=.22); c.lies -= .6
    def top_of(c):                                                       # pale in the middle, rust all along its edge: so one knows it from above; burnt black when it is hit, with a brown ring
        q = np.hypot(c.x - T[0, 3] - T[0, 2] * 42, c.y) / 11.; n = cloud(c.P, .34, 6, 3)
        if hurt: c.lay(c.all, rgb(44, 37, 32), .95); blotch(c, 1.3, .6, .3, 5); c.lay(.42 * np.exp(-((q - .62 - .22 * (n - .5)) / .13) ** 2), rgb(104, 68, 46)); c.lay(.5 * step(.9, 1., q), rgb(70, 48, 36)); c.lies -= 1; return
        rusty_lid(rgb(252, 240, 222), 11.4, (T[0, 3] + T[0, 2] * 42, 0), .34, 4, 10, rgb(150, 96, 58), 1.1)(c); c.lay(.90 * step(.58, .98, q + .55 * (n - .5)), rgb(138, 78, 46) * (.75 + .6 * cloud(c.P, .8, 8, 2))[:, None]); c.lay(.5 * step(.9, 1., q), rgb(84, 50, 34))
    def local(paint): return lambda c: (c.__dict__.update(lz=((c.P - T[:3, 3]) @ T[:3, :3])[:, 2]), paint(c), sooted(c, fires))
    # Hit, it stands as stiff as before, but one crease goes through it from top to bottom, on the side that the camera sees. Lid and wall have the same corners, so no gap is between them
    dent = creased(-57, 50, ((z0, .3), (z0 + 5, 2.6), (z1 + 1, 5.6))) if hurt else None; cols = around_crease(-57) if hurt else 22; M = put((0, 0, 0), UP); held = b.lean; b.on('body', lean=T)
    b.add(skinned(rows, cols, M, dent), local(sheet)); lid_ = lambda c: (top_of(c), sooted(c, fires)); b.add(skinned([(z1 - 1., 10.3), (z1 + .1, 11.0), (z1 + .7, 10.9)], cols, M, dent), lid_, fine=.7); b.add(skinned([(z1 + .7, 10.9), (z1 + 1.9, 6.), (z1 + 2.5, 1.4), (z1 + 2.5, .02)] if not hurt else [(z1 + .7, 10.9), (z1 + .3, 10.1), (z1 - .5, 9.8), (z1 - 1., 6.), (z1 - 1.5, 1.4), (z1 - 1.5, .02)], cols, M, dent, True), lid_)
    b.round([(0, 1.9), (.9, 1.9), (1.1, 1.5), (1.1, 0)], put((3.6, -3.4, z1 + 1.4) if not hurt else (-3.4, 3.2, z1 - 1.5), UP), iron(rgb(86, 70, 58) if not hurt else rgb(46, 38, 33), .5), 10, w=.12)
    b.box((-12, 12), (-11.4, 11.4), (18.5, 19.8), lambda c: (wood(c), sooted(c, fires)), w=.2)
    for s in (-1, 1): b.box((-11.4, 11.4), (s * 9.4 - 1, s * 9.4 + 1), (16.6, 18.5), lambda c: (beam(c), sooted(c, fires)), w=.2)
    casts = [(r * math.cos(q), r * math.sin(q)) for r in (9.7,) for q in np.arange(12) * np.pi / 6]; b.cast.append([Sheet(v_lean(T, sh.at), sh.normal @ T[:3, :3].T, sh.flat, sh.tri) for sh in solid([np.array([(px * k, py * k, z) for px, py in casts]) for z, k in ((z0 - 1, .92), (z1, 1.06))], 0)]); b.on('body'); b.lean = held
    plate = iron(rgb(70, 62, 58), .5); legs = {(1, -1): (0, 0, 18.4), (1, 1): (0, 0, 18.4), (-1, -1): (0, 0, 18.4), (-1, 1): (0, 0, 18.4)} if not hurt else {(1, -1): (0, 0, 17.6), (1, 1): (0, 0, 17.6), (-1, -1): (2.4, 2., 12.4), (-1, 1): (4.6, -2., 12.2)}
    for (i, j), (dx, dy, top) in legs.items(): px, py = 10.6 * i, 9.6 * j; b.bar((px, py, -1), (px - i * 0 + dx * -i * -1, py + dy, top), [(-1.35, -1.35), (1.35, -1.35), (1.35, 1.35), (-1.35, 1.35)], beam, w=.2); (not hurt) and b.box((px - 1.6, px + 1.6), (py - 1.6, py + 1.6), (14.2, 16.4), plate, w=.12)
    if not hurt: bars(b, [(a, e) for i in (-1, 1) for a, e in (((10.6 * i, -8.3, 9.5), (10.6 * i, -2.6, 16.9)), ((10.6 * i, 8.3, 9.5), (10.6 * i, 2.6, 16.9)))] + [(a, e) for j in (-1, 1) for a, e in (((-9.3, 9.5 * j, 9.5), (-3.4, 9.5 * j, 16.9)), ((9.3, 9.5 * j, 9.5), (3.4, 9.5 * j, 16.9)))], 1.3, beam); b.pipe([(2, 2, 17.9), (2, 2, -1)], .9, iron(rgb(112, 118, 118), .5), 8, False); wheel(b, [(2, 2, 3.2)], 1.5, rgb(64, 92, 120))
    else:
        bars(b, [((10.6, -8.3, 9.5), (10.6, -2.6, 16)), ((10.6, 8.3, 9.5), (10.6, 2.6, 16)), ((-16, -10, .7), (-7, -13, .8)), ((-13, 4, .6), (-4, 9, 1.8))], 1.3, beam); puddle(b, (-7, -2), (15, 13), rgb(80, 82, 80), 5, .3)
        heaps(b, TIMBER * .7, ((-13, 1, .3), (4, 5), 1.3, 7), earth=rgb(84, 66, 46), size=(1, 2.6))
    return b

# ---------------------------------------------------------------- water and oil in two steps
def basin(state):
    hurt = state != 'whole'; b = works(state, 768, 1.14, .98); x, y = 4.5, 2.; dark = iron(IRONBLACK, .3)
    hearts = [(15, 4, 33, 15, 8, 9, .95), (-3, 12, 33, 9, 6, 9, .5), (-14, -11, 31, 7, 12, 12, .8), (26, -17, 10, 9, 10, 17, .8), (-22, 20, 8, 10, 10, 16, .7), (-8, -28, 6, 13, 8, 11, .7), (30, 14, 20, 8, 10, 10, .5)] if hurt else []
    wall = smoked(courses(CREAM, (9.6, 19.2), 28.8, .6, 4), hearts); lid = smoked(rusty_lid(rgb(240, 226, 198), 29, (x, y), .55, 5, 12, tone=.86), hearts, veil=.44)
    drum(b, x, y, [(32.4, 28.8), (29.4, 34.7)], wall, lid, 32, 1., dents((-22, -16, 14, 13, 3.), (34, -12, 18, 12, 2.4), rough=.3) if hurt else None, 1., 2.6 if hurt else 0)
    a = np.radians(np.linspace(-118 if not hurt else -80, 150 if not hurt else 120, 24)); water = iron(rgb(92, 106, 112), .45); b.tube([(x + 34.3 * math.cos(q), y + 34.3 * math.sin(q), 26.9 - (1.6 * abs(math.sin(q * 1.5)) if hurt else 0)) for q in a], .75, water, 6, fine=.7)
    for q in np.radians((-56, 168, 60)): px, py = math.cos(q), math.sin(q); b.tube([(x + 30.5 * px, y + 30.5 * py, 30), (x + 34.3 * px, y + 34.3 * py, 30.2), (x + 34.3 * px, y + 34.3 * py, -1)], .7, water, 7, fine=.7); b.round([(0, 1.7), (.6, 1.7)], put((x + 34.3 * px, y + 34.3 * py, 4), UP), VALVE, 10, w=.1)
    gallery(b, x, y, 29.6, 41.2, 31., 174, 236, 4., dark); path = [(-17.4, -32.2, 31.), (-9.5, -35.6, 18.6), (-.5, -36.6, 18.6), (19, -36.8, .3)]
    stairway(b, path if not hurt else path[:3], 5.6, 4., dark)
    if hurt: stairway(b, [(-8, -38, .8), (17, -34, 1.4)], 5.6, 3., dark, M=put((0, 0, 0), np.eye(3))); heaps(b, rgb(128, 120, 106), ((-16, -28, .2), (7, 5), 1.6, 9), ((35, -14, .2), (5, 6), 1.3, 7), earth=rgb(80, 70, 58), size=(.9, 2.6)); spill(b, x, y, 32.4, -34, 42, 11, rgb(84, 84, 78), 6, n=18)
    bars(b, [((-.5, -37, 18), (-.5, -37, -1)), ((-9.5, -36, 18), (-9.5, -36, -1))], .9, dark); b.round([(0, 2.4), (1.6, 2.4), (1.6, 1.9), (1.2, 1.7), (1.2, 0)], put((x + 12, y + 10, 33.6 - (1.6 if hurt else 0)), UP), dark, 12, w=.12)
    return b
def oil_steps(state):
    hurt = state != 'whole'; b = works(state, 768, 1.2, 1.12); x, y = 2.9, 3.5; dark = iron(IRONBLACK, .2); WHITE_ = rgb(222, 218, 214)
    hearts = [(-5, 1, 39, 10, 6.5, 9, .85), (11, 12, 39, 7, 9, 9, .6), (17, -14, 9, 9, 10, 15, .8), (-16, 17, 26, 9, 9, 12, .6), (-15, -12, 7, 10, 9, 13, .7), (22, 12, 6, 8, 11, 10, .6), (4, -20, 20, 7, 7, 8, .4)] if hurt else []
    wall = smoked(courses(WHITE_, (9.8, 19.4), 29.2, .5, 7, rgb(140, 92, 66), 1.1, .45, .6), hearts, seed=8); lid = smoked(rusty_lid(rgb(232, 226, 218), 21.3, (x, y), .35, 6, 12, rgb(146, 112, 88), .84), hearts, seed=8, veil=.34)
    drum(b, x, y, [(24., 29.2), (21.4, 40.9)], wall, lid, 28, .8, dents((22, -12, 16, 12, 3.2), (-12, 20, 34, 9, 2.4), (-16, -10, 12, 9, 1.8), rough=.3) if hurt else None, .9, 3. if hurt else 0)
    ring_rail(b, x, y, 21.8, 40.3, 3.7, -126, 176, dark, .42, 26, .9, gone=(3, 4, 9) if hurt else ())
    gallery(b, x, y, 21.2, 30.8, 40.2, 176, 234, 3.8, dark, lean=None if not hurt else put((-15, -15, 40), turned(('x', 9), ('y', -11))) @ put((15, 15, -40)))
    path = [(-12.6, -20.6, 40.2), (-4, -23.2, 30), (2.6, -23.6, 30), (15.6, -23.4, 21.8), (19.6, -21.2, 21.8), (29.2, -9.4, 12.8), (30, -3, 12.8), (30.2, 13, .3)]
    stairway(b, path if not hurt else path[1:], 5.4, 4., dark, M=None if not hurt else put((0, 0, -1.)) @ put((8, -23, 24), turned(('x', -5))) @ put((-8, 23, -24)))
    bars(b, [((15.4, -25.6, 21), (15.4, -25.6, -1)), ((27, -12.6, 12), (27, -12.6, -1)), ((32.6, -4, 12), (32.6, -4, -1)), ((-3, -25.6, 29), (-3, -25.6, -1))], .9, dark); pipe_ = around_tube(rgb(128, 112, 94), 3)
    b.pipe([(-15, 20, 6), (-20.5, 26, 6), (-20.5, 26, -1)], 1.2, pipe_, 8); b.round([(0, 2.1), (.6, 2.1)], put((-18, 23.2, 6), turned(('z', 133))), RED, 10, w=.1)
    b.round([(0, 2.4), (1.4, 2.4), (1.4, 1.9), (1.1, 1.7), (1.1, 0)], put((x + 8, y + 9, 39.8 - (2. if hurt else 0)), UP), dark, 12, w=.12)
    if hurt: spill(b, x, y, 24., -150, -42, 12, rgb(38, 33, 29), 6); spill(b, x, y, 24., 8, 74, 9, rgb(38, 33, 29), 9, n=16); heaps(b, rgb(116, 110, 104), ((18, -17, .2), (6, 5), 1.5, 9), earth=rgb(56, 50, 46), size=(.9, 2.6))
    return b

# ---------------------------------------------------------------- two tanks that touch
TWO = [(-17.5, .4), (17.5, .4)]
def twins_(state):
    LEVEL = ['whole', 'damaged', 'ruin', 'rubble'].index(state); b = works(state, 768, 1.12, 1.05); hurt, ruin, down = b.hurt, b.ruin, b.down; WALL_, LID_ = rgb(186, 190, 192), rgb(228, 230, 230); slab = lambda c, f=concrete(rgb(150, 142, 124), (10, 10), seed=5, stain=0): (f(c), c.lies.__isub__(.5)); coat = iron(rgb(92, 92, 92), .4)
    fires = [[], [(-24, -14, 10, 9, 14), (26, -13, 8, 9, 12), (-16, 2, 34, 8, 3), (20, 6, 34, 7, 3), (30, 12, 6, 8, 16), (-32, 8, 6, 8, 14)], [(-25, -14, 5, 10, 16), (25, -13, 5, 10, 18), (-16, 2, 33, 9, 3), (21, 5, 33, 9, 3), (33, 9, 4, 9, 16), (-34, 6, 4, 9, 18), (2, 15, 6, 9, 18)], [(-18, 0, 1, 20, 6), (18, 0, 1, 20, 6), (0, -17, 0, 10, 8), (34, 10, 0, 8, 8), (-34, -10, 0, 8, 8)]][LEVEL]
    if LEVEL: b.soot = [(x, y, .5, r) for x, y, r in ([(-27, -16, 8), (29, -14, 8)] if LEVEL == 1 else [(-26, -15, 11), (28, -14, 11), (36, 8, 9), (-36, 6, 9), (2, 16, 9)])]
    b.stack([(-40, -13), (-33, -20), (33, -20), (40, -13), (40, 13), (33, 20), (-33, 20), (-40, 13)], [(-3, 0), (.6, 0)], burnt(slab, fires), w=.25); hearts = [[], [(-23, -7, 33, 9, 7, 9, .8), (24, 7, 33, 8, 10, 9, .8), (27, -11, 8, 8, 8, 15, .8), (-27, -10, 6, 8, 9, 12, .7), (31, 10, 10, 8, 9, 15, .6), (11, -15, 20, 6, 6, 8, .4)], [(-20, -4, 33, 10, 8, 9, .62), (23, 6, 33, 9, 11, 9, .7), (26, -12, 9, 9, 9, 17, .66), (-26, -11, 7, 9, 10, 15, .62), (32, 9, 10, 9, 9, 17, .5), (-33, 7, 8, 9, 9, 15, .5)], []][LEVEL]; over_ = dict(veil=(0, .30, .44, .6)[LEVEL], foot=(7., 7., 10., 10.)[LEVEL], seed=6); wall = smoked(courses(WALL_, (11.2, 22.4), 31.6, .7, 3, rgb(150, 100, 74), 1.06, .5, .8), hearts, **over_)
    if down:
        for (x, y), s, left in zip(TWO, (4, 9), (.20, .16)): torn(b, x, y, .4, 15.5, 17.3, left, WALL_, .9, s, 30, lid=False, heap=rgb(104, 84, 66)); rubble(b, (x + 2, y + 2, .8), (12, 11), 4, rgb(104, 92, 80), 9, s, rgb(88, 68, 52), .6)
        for (px, py, pz, r), turn in (((-9, 8, 7.5, 12), (-30, 20, 0)), ((25, -10, 5.5, 11), (26, 12, 40))): b.add(lathe([(0, r), (1.2, r * .55), (.7, 0)], 16, 0), burnt(rusty_lid(LID_, r, (px, py), .6, 3, 8, ORANGE), fires), put((px, py, pz), turned(('x', turn[0]), ('y', turn[1]), ('z', turn[2]))) @ put((0, 0, 0), UP))
        stairway(b, [(-16, -18, 8), (14, -4, 4)], 3.4, 1., coat, step_=1.4); bars(b, [((-38, -8, 1), (-26, -17, 2)), ((6, 16, 1), (20, 18, 3)), ((34, 8, 1), (38, 16, 2))], .9, coat); heaps(b, rgb(108, 98, 88), ((0, 15, .6), (6, 4), 2.4, 7), ((-36, 11, .5), (4, 5), 2, 6), ((36, -12, .5), (4, 5), 2, 6), earth=rgb(78, 62, 50)); return b
    for i, ((x, y), deep) in enumerate(zip(TWO, ((0, 0), (1.3, 1.), (3., 3.6))[LEVEL])):
        s = 1 if i else -1; r = 17.35; dent = dents((x + s * 14, y - 12, 18, 11, deep * 1.2), (x + s * 8, y + 15, 24, 10, deep), (x - s * 3, y - 17, 27, 8, deep * .8), rough=.22 * deep, seed=3 + i) if hurt else None
        cols, n = 24, 2 if not hurt else 7; M = put((x, y, 0), UP); b.add(skinned([(z, r) for z in np.linspace(.2, 31.2, n)] + [(31.6, r - .35)], cols, M, dent), around_(wall, x, y)); fall = lambda P, N, x=x, y=y, d=deep: dent(P, N) * .3 + V(0, 0, -1) * (d * (1.15 * step(r, r * .4, np.hypot(P[..., 0] - x, P[..., 1] - y)) + .5 * np.sin(3 * np.arctan2(P[..., 1] - y, P[..., 0] - x) + i) * step(r * .2, r * .8, np.hypot(P[..., 0] - x, P[..., 1] - y))))[..., None]
        b.add(skinned([(31.5, r - .2), (31.9, r - .7), (33.2, r * .6), (34.4, 6.2)] + ([(34.5, 5.8)] if not hurt else []) + [(34.6, .02)], cols, M, fall if hurt else None, True), smoked(rusty_lid(LID_, r, (x, y), .5, 4 + 3 * i, 8, ORANGE, .8), hearts, **over_)); casts_round(b, x, y, [(0, r - .3), (31.2, r - .3), (33.5, 7)])
        b.add(lathe([(-.8, 6.1), (.5, 6.1), (.5, 5.2), (.1, 5.), (.1, 0)], 18, .15), burnt(lambda c: (iron(rgb(92, 92, 92), .3)(c), c.lay(step(4.9, 4.7, np.hypot(c.b, c.c)) * (c.LN[:, 0] > .5), rgb(66, 68, 72)), c.lay(step(2.3, 2., np.hypot(c.b, c.c)) * (c.LN[:, 0] > .5), rgb(122, 124, 140))), fires), put((x, y, 34.6 - deep * 1.15), UP))
    if ruin: # A lid that has burst open
        a = np.linspace(0, 2 * np.pi, 13)[:-1]; g = np.random.default_rng(5); k = 5.4 * g.uniform(.65, 1.2, 12); ring = lambda q, z: np.c_[25 + np.cos(a) * k * q, 7 + np.sin(a) * k * q, np.full(12, z) + g.uniform(-.7, .7, 12) * (q > 1)]; b.add(soft(np.array([ring(1.3, 31.), ring(1, 33.4)]), True), iron(rgb(104, 96, 88), .7)); b.floor(ring(1.03, 0)[:, :2], 31.6, rgb(20, 18, 17))
    climb(b, (-30.4, 13.6, .6), (-30.4, 13.6, 31.4), 3.); climb(b, (5.6, -13.7, .6), (5.6, -13.2, 32.6), 3.)
    b.stack([(-11, -16.8), (1.6, -16.8), (1.6, -9), (-11, -9)], [(-.5, 0), (3.6, 0)], slab, w=.2); pipe_ = around_tube(rgb(128, 118, 106), 3); b.pipe([(-4, -12.6, 3.6), (-4, -12.6, 9.8), (-4, -6, 9.8)], 1.2, pipe_, 8); b.round([(0, 2.), (.6, 2.)], put((-4, -12.6, 7.4), UP), VALVE, 10, w=.1)
    for px, py in ((6.8, 17.4), (-.4, 13.6)): b.pipe([(px, py + 1, -.5), (px, py + 1, 5.6), (px - 1.6, py - 5, 8.4)], 1.1, pipe_, 7)
    if hurt: q = [((-29, -18, .4), (6, 3), 1.5, 8), ((33, -15, .4), (4, 4), 1.5, 7)] + [((2, 17, .4), (7, 3), 1.8, 8), ((-37, 8, .4), (3.5, 6), 1.8, 7), ((38, 8, .4), (3.5, 6), 1.6, 7)] * ruin; heaps(b, rgb(122, 114, 104), *q, earth=rgb(76, 64, 54), size=(1, 2.8))
    return b

# ---------------------------------------------------------------- poison that lies
def toxin(state):
    LEVEL = ['whole', 'damaged', 'ruin', 'rubble'].index(state); hurt = LEVEL > 0; b = works(state); r, y = 9., -.5; SHINE = SLIME * .30; brown = iron(OLDBROWN, .6); pipe_ = around_tube(PIPE * .58, 2); BLACK_ = iron(rgb(40, 38, 36), .25); fires = [[], [(22, -6, 4, 6, 7)], [(22, 0, 4, 9, 8)], [(-16, -4, 0, 9, 5), (14, 2, 0, 9, 5)]][LEVEL]
    def base(c, f=steel(rgb(41, 40, 41), r, 51.5, 7, rust=.5, colour=rgb(52, 46, 32), grime=rgb(17, 17, 16), low=.6), g=steel(rgb(164, 154, 136), r, 51.5, 7, rust=.9, colour=rgb(112, 84, 44), grime=rgb(58, 54, 42), low=.6)):          # nearly black where the gas tank is white, its ends dull and stained: so one tells poison from gas
        u = c.lie[0]; f(c); was, lies = c.col.copy(), c.lies.copy(); g(c); c.col = mix(was, c.col, np.maximum(.42 * step(3.1, 2.7, u), step(48.4, 48.8, u))); c.lies = lies; v, w = c.lie[1], c.lie[2]; worn_ = step(.70, .66, cloud(c.P * V(1, 1, 1.4), .9, 9, 3)) * (1 - .5 * step(.56, .46, cloud(c.P, .16, 4, 3))); c.lay(.94 * band(15, 29.5, u, .08) * band(-1.0, 1.3, w, .08) * worn_, rgb(150, 34, 27)); c.lay(.4 * step(.52, .70, cloud(np.c_[u * .5, v * .1, w * .12], 1., 12, 3)) * (u > 48.4) * (w < 4), rgb(72, 60, 40))          # its red field is narrow and worn off in flakes, with a clear edge
    bare_ = steel(rgb(196, 194, 186), r, 51.5, 11, rust=.9, colour=rgb(128, 96, 62), grime=rgb(92, 78, 52), low=.85)
    def stripped(c):                                                     # the fire has taken its black paint off: pale sheet with brown and grey streaks, black only at the holes and the crushed ends, a remnant of the red field
        u, v, w = c.lie; bare_(c); run, rag, fine = cloud(np.c_[u * .34, v * .07, w * .10], 1., 21, 3), cloud(c.P, .17, 22, 4), cloud(c.P, .6, 23, 3); c.lay(.60 * step(.50, .70, run), rgb(112, 104, 92)); c.lay(.72 * step(.56, .72, .6 * run + .4 * rag) * step(.9, -.2, w / r), rgb(120, 88, 54)); c.lay(.5 * step(.58, .70, rag) * step(.44, .58, fine), rgb(66, 60, 54)); c.lay(.62 * step(.1, -.7, w / r + .6 * (run - .5)), rgb(86, 72, 46)); c.lay(.85 * step(.56, .62, cloud(c.P * V(.7, 1, 1), .16, 14, 4)) * step(.35, -.25, w / r), rgb(52, 48, 44))
        c.lay(.92 * (LEVEL < 2 or 1. * (c.y < -4) * (u < 25)) * band(15, 29.5, u, .1) * band(-1.1, 1.2 if LEVEL < 2 else .2, w, .1) * step(.50, .44, cloud(c.P * V(1, 1, 1.3), .36, 9, 3)), rgb(150, 46, 36)); c.lies -= .6; c.col = np.minimum(c.col * GLEAM, 1); LEVEL == 2 and c.lay(.52 * step(24, 34, u + 9 * (rag - .5)), rgb(82, 76, 70))          # its far end is grey with smoke, the near one pale
    GLEAM = (1, .99, 1.30)[min(LEVEL, 2)]
    drips = [[], [(-4, -9, 16), (9, 5, 19), (16, -8, 14), (-15, -6, 13)], [(-8, -7, 7.6), (15, -4, 8), (3, 6, 8.6)], []][LEVEL]; HOLES_ = [[], [(-4, -9, 17, 2.2), (16, -8.4, 15.4, 2.), (22.6, -4, 9, 3.4)], [(-8, -8, 7.4, 2.4), (14, -6, 7.4, 2.), (22.6, -2, 5, 4.6)], []][LEVEL]
    def skin(c):
        (stripped if hurt else base)(c); n = cloud(c.P * V(1, 1, .5), .5, 9, 2)
        for px, py, pz, q_ in HOLES_: d = np.linalg.norm(c.P - V(px, py, pz), axis=1) / q_ + .9 * (cloud(c.P, .5, 12, 3) - .5); c.lay(.75 * step(2.1, 1., d), rgb(52, 46, 42)); c.lay(.96 * step(1.05, .8, d), CHAR_)
        for i, (px, py, pz) in enumerate(drips):                          # it wells out of a hole and runs down, thinner and thinner; over the crushed one it has run along
            wide_ = 1.9 - .15 * np.clip(pz - c.z, 0, 9) if LEVEL < 2 else 3.4 - 1.2 * (i % 2); d = np.hypot((c.x - px + .35 * (pz - c.z) * (n - .5)) / wide_, (c.y - py) / (3.2 if LEVEL < 2 else 1.3)); run = step(1.25, .80, d + 1.5 * (n - .5) + (.09 if LEVEL < 2 else .045) * np.maximum(pz - c.z, 0) + .7 * np.maximum(c.z - pz, 0)); c.lay(run, SLIME); c.lay(run * step(.5, .1, d), SLIME * 1.25); c.glow = c.glow + run[:, None] * SHINE * (1 if LEVEL < 2 else .35); c.lies -= run
        sooted(c, fires, much=.55 if hurt else 1.)
    if LEVEL == 3:
        saddle(b, 16, 1.5, 3.2, 8, 9, put((16, 1.5, 0), turned(('x', 14), ('z', 32))) @ put((-16, -1.5, .6)), coat=BLACK_); steel_ = (rgb(100, 95, 88), rgb(76, 71, 66), rgb(122, 116, 106)); gla.scraps(b, [(-17, -3, .8, 20, 11, 8), (-10, 6, 1, 110, 9, 6), (10, -6, .9, 70, 10, 7), (17, 7, .8, 160, 8, 6), (-5, -9, .6, 10, 7, 5)], 6, steel_, .4)
        b.add(skinned([(0, .02), (.3, 4), (1., 7.4), (2.4, 8.2), (6, 8.)], 16, put((-19, -4, 2.4), turned(('y', 64), ('z', 28))), dents((-20, -6, 4, 6, 1.4), rough=.3)), burnt(lambda c, f=steel(rgb(206, 206, 196), 8, 20, 4, rust=.5, colour=rgb(150, 122, 50), ends=False): (c.__dict__.update(lie=(c.a, c.b, c.c)), f(c), np.multiply(c.col, .62, out=c.col)), fires, much=.8)); [b.tube([a, e], .6, pipe_, 6, fine=.6) for a, e in (((-8, 3, .6), (8, 6, 1.2)), ((2, -9, .5), (12, -2, 2.2)), ((-4, 1, 3), (-1, 7, .6)))]
        litter(b, (0, 1, .4), (22, 14), 16, (1, 2.6), (rgb(112, 106, 98), OLDBROWN, rgb(84, 80, 74)), seed=5); return b
    if LEVEL == 2:
        boiler(b, (-25, 0, 4.4), (24.5, .5, 3.4), r, skin, lambda P, N, f=pressed((0, -5.4, 8.0, .06, -.50, .86), (10, -2, 6.6, -.14, .08, 1), (-12, -3, 8.3, .05, -.12, .98), (23, 0, 3, 1, -.12, .36), rough=.3): f(P - V(0, 0, 1) * (.30 * np.clip(P[..., 2] - 3, 0, 99))[..., None], N) - V(0, 0, 1) * (.30 * np.clip(P[..., 2] - 3, 0, 99))[..., None]); saddle(b, 22.5, 4, 4.2, 13, lean=put((22.5, 4, 0), turned(('y', 24), ('z', 24))) @ put((-22.5, -4, -.4)), coat=BLACK_)
        b.tube([(-15, -14, .6), (-21, -15, .6), (-26, -12, 3.4), (-26, -6, 6)], .55, brown, 6); b.tube([(0, 4, 9.2), (9, 8, 8.6), (20, 5, 8)], .55, pipe_, 6); b.tube([(6, 3, 8), (12, 9, 8.8)], .6, brown, 6); heaps(b, rgb(104, 98, 92), ((20, -8, .2), (6, 4), 1.4, 8), earth=rgb(62, 56, 48), size=(.8, 2.4)); return b
    lean = None if not hurt else put((20, y, 2), turned(('y', -6), ('x', 7))) @ put((-20, -y, -2)); dent = pressed((-4, -4.6, 18.2, .12, -.66, .75), (-15, -2, 19.4, -.16, .05, 1), (12, 3, 20.2, .10, .30, .95), (4, -8.6, 10, .05, -1, -.1), rough=.3) if hurt else None
    boiler(b, (-27, y, 13.3), (24.4, y, 13.3), r, skin, dent, lean=lean); saddle(b, 19.5, y, 7.2, 12.5, coat=BLACK_); (not hurt) and saddle(b, -21, y, 7.2, 12.5, coat=BLACK_)
    if not hurt:
        b.round([(-1.2, 2.), (1., 2.), (1., 2.4), (1.5, 2.4), (1.7, 1.2), (1.7, 0)], put((16, y, 22.), UP), BLACK_, 12, w=.12); b.tube([(-28, -.4, -.5), (-28, -.4, 23), (-27.2, -.4, 23.8), (-17.2, -.4, 23.8), (-16.4, -.4, 23), (-16.4, -.4, 21)], .55, BLACK_, 7, fine=.6); b.tube([(-13.4, -11.6, -.5), (-13.4, -11.6, 9)], .65, brown, 7); b.tube([(7.6, -11.6, -.5), (7.6, -11.6, 9)], .65, brown, 7); wheel(b, [(-13.4, -11.6, 8.9), (7.6, -11.6, 8.9)], 1.2, RED)
        for path in ([(-13.4, -11.6, 2.2), (-13.4, -15.6, 2.2), (7.6, -15.6, 2.2), (7.6, -11.6, 2.2)], [(-13.4, -11.6, 5.8), (-13.4, -7.6, 5.8), (7.6, -7.6, 5.8), (7.6, -11.6, 5.8)], [(-13.4, -11.6, 7.7), (-13.4, -13.6, 7.7), (7.6, -13.6, 7.7), (7.6, -11.6, 7.7)]): b.pipe(path, .5, pipe_, 6, False)
        danger(b, (24.2, y, 12), 0, 2.2); danger(b, (-26.9, y, 12), 180, 2.2)
    else:
        saddle(b, -19, y - 2, 4, 12, lean=put((-19, y, 0), turned(('y', -28))) @ put((19, -y, 0)), coat=BLACK_); b.tube([(-30, -3, 12.5), (-29, -2, .6), (-20, -6, .7)], .55, brown, 6); b.pipe([(-15, -14, .6), (-12, -16, .6), (6, -15.4, .7), (9, -12, 1.8)], .5, pipe_, 6, False); b.tube([(-4, -12, .6), (3, -17, 2.6)], .6, brown, 6)
    return b

MAKERS = dict(pmgsstgtk01=gas_lying, pmgsstgtk02=gas_ball, pmwtrtwr=water_tower, pmwtrsttk=basin, pmoilsttk=oil_steps, cbtoiltnk2=twins_, pmtoxictnk=toxin)
SAME = dict(pmwtrtwr=('pmwtrtwr02',))                                     # the game has this tower under two names
HIDES = dict(pmgsstgtk01=('', 'DAMAGE BITS03, OIL TANK'), pmgsstgtk02=('OBJECT01',) * 2, pmwtrsttk=('OBJECT01',) * 2, pmoilsttk=('OBJECT01',) * 2, cbtoiltnk2=('CBTOILTNK2', 'DEBRIS01, CBTOILTANK01', 'DEBRIS01, CBTOILTANK01', 'DEBRIS01, CBTOILTANK01 RU'), pmtoxictnk=('',) * 4)
def make(house, state):
    b = MAKERS[house](state); b.replaces = [name + ENDS[state] for name in (house, *SAME.get(house, ()))]; b.without += [q for q in HIDES.get(house, ('',) * 4)[list(ENDS).index(state)].split(', ') if q]; return b

